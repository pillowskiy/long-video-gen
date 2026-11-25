# The model

**Status:** agreed on 2026-11-25. The decisions behind it are ADR-0001 to ADR-0011, and the evidence is `investigate.md`. Questions still open are at the end.

## In short

**The person describes a film; the library turns the description into steps and makes the ones that are missing.**

- **The description** is a bible, a storyboard and the selected takes.
- **A step** is one generation or one local media operation. Its key is the hash of what it is made from.
- **A step is made only once.** Rendering makes the steps the description needs and does not have yet. A revision changes the description, and the steps it no longer has are exactly what must be made again.
- **Cost before anything runs.** The price of a render or of a fix is the price of the missing steps, known before it runs.
- **History in, events out.** Everything that happens is an event: a fact the library yields and the API stores. A film is rebuilt from its events.
- **The analogy is a planner over a state file:** the description is the configuration, the quote is the plan with its price, the render is the apply, the events are the state.

## Concepts

| Concept        | What it is                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Film**       | One idea turned into one video: its description, its profile and its history                                                         |
| **Bible**      | What must not change: the look (style, mood, camera language) and the references                                                     |
| **Reference**  | A character or a place, described in words and drawn as an image                                                                     |
| **Storyboard** | Keyframes and segments in turn: K0 S1 K1 ... SN KN                                                                                   |
| **Keyframe**   | A still moment the film passes through: place, light, pose, and the references it shows                                              |
| **Segment**    | One continuous action of 5-15 s from the keyframe before it to the keyframe after it, with its camera move. A person calls it a part |
| **Takes**      | The film's selection: which take of each part is chosen                                                                              |
| **Step**       | One generation (draw, animate, extend, write) or one local operation (frame, trim, compose), with a key                              |
| **Card**       | A model as the engine offers it: its endpoint, operation, limits, price and how it renders a request                                 |
| **Strategy**   | How the storyboard is cut into steps and how parts continue each other: anchors, chain, extend                                       |
| **Profile**    | A strategy with its cards and its policy (k, retakes, thresholds, concurrency): one testable hypothesis                              |
| **Revision**   | A proposed change of the description, with its price and the parts it affects, before it is applied                                  |
| **Quote**      | The price of the steps without outputs: certain, and likely with retakes                                                             |
| **Budget**     | The cap the person approved for a render                                                                                             |
| **Event**      | A resolved fact: a step sent, made or failed; a revision applied; a render halted                                                    |

## Rules

1. **The person changes only the description.** Everything else is derived or recorded.
2. **A step's key is the hash of its card, its structured request, its take and the keys of its inputs.** A key that has an output never runs again; an output is never overwritten.
3. **The price of any change is the quote after it,** shown before it is applied.
4. **No request is sent before its intent and reservation are stored.** Spent plus reserved never exceeds the budget.
5. **A request is paid for at most once.** An unknown outcome is found at fal, never resent blindly.
6. **No transitions between parts.** A seam repairs a few frames at most.
7. **A failed step holds back only what depends on it.**
8. **Events are resolved deltas, never rewritten;** `evolve` applies them and decides nothing.

## The description

```ts
type Film = {
  idea: Idea;
  profile: ProfileName;
  bible: Bible;
  storyboard: Storyboard;
  takes: Takes;
};

type Idea = { text: string; seconds: number; aspect: '16:9' | '9:16' | '1:1' };
type Bible = { look: Look; references: Reference[] };
type Look = { style: string; mood: string; camera: string };
type Reference = { id: ReferenceId; name: string; description: string };

type Storyboard = { keyframes: Keyframe[]; segments: Segment[] }; // segment i runs keyframes[i] to keyframes[i + 1]
type Keyframe = { id: KeyframeId; description: string; shows: ReferenceId[] };
type Segment = { id: SegmentId; action: string; camera: string; seconds: number };

type Takes = Record<PartId, number>; // absent means take 0
```

The writer, an LLM call that is itself a step, drafts this from the idea:

- one continuous take;
- one action per segment, phrased as a continuation;
- keyframes as full frames at clean poses;
- who appears in each keyframe.

The person edits it as text before paying for anything else.

## From description to steps

`compile(film, strategy, cards)` is pure and returns the steps in topological order. Each step has a key, a card, a structured request and its inputs.

**anchors**

| Part        | Step    | Operation       | Inputs                              |
| ----------- | ------- | --------------- | ----------------------------------- |
| reference r | `ref:r` | draw            | none                                |
| keyframe k  | `key:k` | draw            | the `ref` it shows                  |
| segment s   | `seg:s` | animate         | `key` before and after; their `ref` |
| the film    | `film`  | compose (local) | every `seg`, in order               |

**chain:**

- Only K0 is drawn; the other keyframes are words in a request ("ends with ...").
- `seg:s1` comes from `key:K0`.
- Each next `seg` comes from `frame:last(seg before)`, a local step.

**extend:**

- `seg:s1` as in chain.
- Each next `seg` is an extend of `trim:tail(seg before)`, a local step that keeps the source within the model's limits.
- The composer drops the repeated head.

```
anchors:  ref ─► K0   K1   K2   K3
                  \  / \  / \  /
                   S1   S2   S3 ─► film

chain:    ref ─► K0 ─► S1 ─► frame ─► S2 ─► frame ─► S3 ─► film
extend:   ref ─► K0 ─► S1 ─► tail ─► S2 ─► tail ─► S3 ─► film
```

A structured request carries no prompt string; the card renders it for its endpoint:

```ts
type AnimateRequest = {
  action: string;
  camera: string;
  look: Look;
  seconds: number;
  resolution: Resolution;
  first?: Asset;
  last?: Asset;
  references: { name: string; image: Asset }[];
};

type Card<Request> = {
  name: CardName;
  version: number;
  operation: Operation;
  limits: Limits; // seconds, resolutions, first and last frame, references
  price(request: Request): Micros; // integer micro-dollars
};
```

A strategy declares what it needs (anchors: `animate` with first and last frames). A profile is checked against its cards when it is chosen.

## The decider

```ts
decide(command, state): FilmEvent[]     // rules: budget, limits, retries, gate, best-of-k
evolve(state, event): FilmState         // applies a fact; decides nothing
react(state, now): Work[]               // what must happen next
```

```ts
type Command =
  | { type: 'draft'; idea: Idea; profile: ProfileName }
  | { type: 'revise'; changes: Change[]; expectedVersion: number }
  | { type: 'render'; budget: Micros; until?: 'keyframes' }
  | { type: 'stop' }
  | { type: 'dispatch'; key: Key } // from react: a step is ready
  | { type: 'accepted'; key: Key; attempt: number; requestId: string }
  | { type: 'produced'; key: Key; attempt: number; output: Output; cost: Micros }
  | { type: 'failed'; key: Key; attempt: number; kind: 'transient' | 'refused'; reason: Reason }
  | { type: 'missing'; key: Key; attempt: number }; // find: the request never reached fal

type FilmEvent =
  | {
      type: 'drafted';
      data: { idea: Idea; profile: ProfileName; bible: Bible; storyboard: Storyboard };
    }
  | { type: 'revised'; data: { changes: ResolvedChange[]; affects: PartId[]; quote: Quote } }
  | { type: 'render-started'; data: { budget: Micros; until?: 'keyframes' } }
  | { type: 'step-sending'; data: { key: Key; attempt: number; reserved: Micros; at: string } }
  | { type: 'step-submitted'; data: { key: Key; attempt: number; requestId: string } }
  | { type: 'step-made'; data: { key: Key; attempt: number; output: Output; cost: Micros } }
  | {
      type: 'step-failed';
      data: { key: Key; attempt: number; kind: 'transient' | 'refused'; reason: Reason };
    }
  | { type: 'take-doubted'; data: { part: PartId; take: number; measures: Measures } }
  | { type: 'take-selected'; data: { part: PartId; take: number; by: 'person' | 'gate' } }
  | { type: 'render-halted'; data: { reason: 'budget' | 'refused' | 'stopped'; needs?: Micros } }
  | { type: 'render-finished'; data: { video: Asset; spent: Micros } };

type Work =
  | { do: 'dispatch'; step: Step } // becomes a command; decide reserves or halts
  | { do: 'poll'; step: Step; requestId: string }
  | { do: 'find'; step: Step; attempt: number } // a sending without a request id
  | { do: 'make'; step: Step }; // a local step: frame, trim, compose
```

**A step's state is read from its events:**

| State     | From                            | Next                                                       |
| --------- | ------------------------------- | ---------------------------------------------------------- |
| waiting   | derived: an input has no output | ready                                                      |
| ready     | derived: inputs made, no event  | sending, if `decide` reserves it                           |
| sending   | `step-sending`                  | submitted; or, after `find`, submitted or retried          |
| submitted | `step-submitted`                | made or failed                                             |
| failed    | `step-failed`: transient        | sending again after a backoff, up to a limit; then refused |
| failed    | `step-failed`: refused          | nothing: the person revises, which makes a new key         |
| made      | `step-made`                     | final                                                      |

## The flow

```ts
async function* render(state, { budget, until, signal }): AsyncIterable<FilmEvent> {
  // yields decide(render); then, until finished, halted or aborted:
  //   for each work in react(state, now), run it through engine, codec or composer,
  //   pass its result to decide as a command, yield each event and evolve the state
}
```

- **Write-ahead by construction.** A yielded event is stored by the consumer before it pulls the next. The flow sends a request only after its `step-sending` has been pulled past, so no effect happens before its fact is stored.
- **Parallel work, ordered events.** Independent steps run at once. Their results come back as commands one at a time, so events have one order.
- **Restart.** The API rebuilds the state from history and starts the flow; `react` sees submitted requests to poll and sending ones to find.
- **Stop or revise during a render.** The API aborts the flow, stores the revision and starts it again. Submitted requests stay in history and are polled by the new flow.
- **Progress is a signal, not an event.** Queue positions and logs are published for the person, never stored.

## Paying at most once

| Moment                                | What protects the money                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| Before the POST                       | `step-sending` with the reservation is stored; the budget sees it                     |
| The POST                              | sent once, without the client's automatic retry                                       |
| Crash or lost response after the POST | `react` asks the engine to find the request at fal by endpoint, time window and input |
| Found                                 | adopted as submitted, polled by its id                                                |
| Absent after the window               | the attempt never reached fal; it may be sent again                                   |
| Result                                | stored in assets, then `step-made`; storing by content makes a repeat harmless        |

## Quality

- **Requests are deterministic.** The seed comes from the key, prompt expansion is off, and the card pins endpoint and resolution.
- **A made clip is measured by the codec:**
  - its first and last frame against the frames it was meant to meet;
  - the seam step relative to the clip's own frame-to-frame differences;
  - freezes and length.
- **`decide` judges the clip with the profile's thresholds.** A doubtful clip is retaken within the profile's limit and the budget, and the best-scoring take is selected.
- **Best of k is a profile setting.** With a pass rate p from the evals, a part is good with probability `1 - (1 - p)^k`, and the quote prices it.

## The composer

The composer joins the selected clips of the film into one video through the codec:

1. It normalises each clip once: size, fps, pixel format, colour tags, timebase, every frame a keyframe.
2. It treats each seam by its strategy:
   - anchors and chain drop the duplicated first frame;
   - extend drops the repeated head, found by aligning the clips.
3. It repairs a seam only when the measures ask for it: a colour gain ramp, or a blend of at most 6 frames where motion is low.
4. It keeps native audio with a short crossfade at seams.
5. It encodes once. The output carries the frame where each segment starts.

## Revisions and what they cost

```ts
const film = studio.film(history);
const revision = film.revise(rewrite('s3', { action }), redraw('k3', { description }));
revision.affects; // parts whose steps change
revision.quote(); // their price, before anything is applied
revision.events; // what the API stores to apply it
```

What a change makes again follows from the keys:

| Change                      | anchors                                    | chain and extend                             |
| --------------------------- | ------------------------------------------ | -------------------------------------------- |
| Retake or rewrite segment i | S(i)                                       | S(i) to S(N)                                 |
| Redraw keyframe i           | K(i), S(i), S(i+1)                         | S(i) to S(N)                                 |
| Insert a segment after i    | a keyframe and 2 clips                     | the new clip and every one after             |
| Remove segment i            | S(i+1)                                     | S(i+1) to S(N)                               |
| Edit a reference            | the keyframes that show it, their segments | everything after the first use               |
| Select an earlier take      | nothing                                    | nothing, if its successors were made from it |

## Money

- **Prices come from the cards** in integer micro-dollars. Unit prices can be refreshed from fal's pricing API.
- **A quote has two lines:** the certain price of the missing steps, and the likely price with retakes at the measured share.
- **Reservations and spend are folded from events, never counted.** Spend reads the costs of `step-made`; reservations read the prices of `step-sending` and `step-submitted`. Real per-request cost can be read from fal's billing events when the key allows.

## Data formats

- **A library event is `{ type, data }`.** It is a resolved delta, self-sufficient for `evolve`, and never a snapshot.
- **The API adds its own envelope:** stream, version, id, recorded time.
- **The browser receives `view(state)` at version N,** then events over SSE with the version as id. It applies them with the same `evolve`, resumes with `Last-Event-ID`, and fetches a new snapshot on a gap.
- **Values are JSON-safe:** micro-dollars, ISO-8601 UTC, integer milliseconds or frames, and assets by hash, never by URL.
- **Stored events are never rewritten.** New fields are optional; an incompatible change is a new type read through `readEvent`.

## The library and the API

```ts
const studio = createStudio({
  engine: fal({ credentials }), // generation
  codec: ffmpeg(), // decode, measure, encode
  assets: diskAssets(directory), // where files live; the API may give another implementation
});

for await (const event of studio.draft({ idea, profile })) await events.append(id, event);

const film = studio.film(await events.load(id));
film.quote();

for await (const event of film.render({ budget, until: 'keyframes', signal })) {
  await events.append(id, event);
  stream.publish(id, event);
}
```

| The library (`@long-video/studio`)                              | The API                                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Description, revisions, strategies, keys, quote                 | Stores events per film with an expected version                      |
| `decide`, `evolve`, `react`, `view` (pure, also in the browser) | Rebuilds films from events; serves views and the event stream        |
| Engine (fal), codec (ffmpeg), composer, the flow                | Resumes unfinished renders on start; stops and restarts on revision  |
| Depends on an engine, a codec and assets, given by the app      | Serves HTTP and files; validates commands with the library's schemas |

## Left out of the first version

ADR-0009 lists what the first version deliberately does without, and where each would plug in:

- a workflow engine and a job queue;
- a DI container;
- several API instances;
- auth and hosting;
- webhooks;
- an agentic planner;
- an LLM or VLM judge;
- identity embeddings;
- sweeping unused outputs.

None of them changes the model: each lands in the API, in the writer step, or as a new source of measures that `decide` reads.

## Open questions

- **The writer.** Which LLM on fal drafts the description (fal's `openrouter/router` offers structured output, priced by tokens), and the exact schema of its answer.
- **Unverified, checked first with runs of cents (ADR-0011):**
  - Does H3 reproduce a clip from the same seed?
  - Is the repeated head of an extend billed?
  - Is a 422 refusal billed?
  - Does the assignment's key reach fal's platform API?
- **The screens.** `investigate.md` §7 lists the patterns found; the flow is agreed with the web slice.

Settled since: the model per purpose and the recommended settings (ADR-0010), and how real runs are spent and recorded (ADR-0011).
