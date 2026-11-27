# The model

**Status:** agreed on 2026-11-25, simplified the same day after a cold review; changed on 2026-11-26 after the seam study: parts continue each other (ADR-0012) and the composer measures every seam (ADR-0013). The decisions behind it are ADR-0001 to ADR-0013, and the evidence is `investigate.md`. Questions still open are at the end.

## In short

**The person describes a film; the library turns the description into steps and makes the ones that are missing.**

- **The description** is a bible, a storyboard and the selected takes.
- **A step** is one generation or one local media operation. Its key is the hash of what it is made from.
- **A step is made only once.** Rendering makes the steps the description needs and does not have yet.
- **A revision is a new version of the description.** The steps it no longer has are exactly what must be made again, and their price is known before anything runs.
- **History in, events out.** Everything that happens is an event: a fact the library yields and the API stores. A film is rebuilt from its events.

## Concepts

| Concept        | What it is                                                                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Film**       | One idea turned into one video: its description, its profile and its history                                                                                          |
| **Bible**      | What must not change: the look (style, mood, camera language) and the references                                                                                      |
| **Reference**  | A character or a place, described in words and drawn as an image                                                                                                      |
| **Storyboard** | The opening keyframe, then segments in order: K0 S1 S2 ... SN                                                                                                         |
| **Keyframe**   | The film's opening frame: place, light, pose, and the references it shows                                                                                             |
| **Segment**    | One continuous action that continues the segment before it, with its camera, sound and lines; 5-15 s in a film, within the model's limits. The screens call it a part |
| **Takes**      | The selected take of each reference, the keyframe and each segment; part of the description                                                                           |
| **Step**       | One generation (draw, animate, write) or one local operation (a clip's last frame or tail, compose), with a key                                                       |
| **Model**      | A model as the engine offers it: its endpoint, operation, limits, price, and how it builds the endpoint's input from a request                                        |
| **Strategy**   | How the storyboard becomes steps and how segments continue each other: from the last frame of the one before, or by extending its last seconds                        |
| **Profile**    | A strategy with its models and settings: one model that opens the film, one that continues it; one testable configuration                                             |
| **Revision**   | A new version of the description, with the parts it affects and its price, before it is applied                                                                       |
| **Quote**      | The price of the steps without outputs, plus a stated allowance for retakes                                                                                           |
| **Budget**     | The cap the person approved for a render                                                                                                                              |
| **Event**      | A fact: the description drafted or revised, a step sending, submitted, made, failed or unknown, a render halted                                                       |

## Rules

1. **The person changes only the description,** takes included. Everything else is derived or recorded.
2. **A step's key is the hash of its model and version, its request, its take and the keys of its inputs.** Files enter at dispatch, not in the key, so every key of a new film is known before anything runs. A key that has an output never runs again; an output is never overwritten.
3. **The price of any revision is the quote after it,** shown before it is applied.
4. **No request is sent before its reservation is stored.** Spent plus reserved never exceeds the budget.
5. **A request is paid for at most once.** An outcome we cannot confirm is held with its reservation and shown to the person, never resent automatically.
6. **No transitions between parts.** Each part continues the one before it; a seam only drops the repeated frame, lays the sound on the picture's timeline and ramps the level of the sound after it to meet the sound before.
7. **A failed step holds back only what depends on it.** A render goes as far as it can.
8. **Events are facts, never rewritten.** `evolve` applies them and decides nothing.

## The description

```ts
type Film = {
  idea: Idea;
  profile: ProfileName;
  bible: Bible;
  storyboard: Storyboard;
  takes: Takes;
};

type Idea = { text: string; seconds: number; aspect: '16:9' | '9:16' | '1:1' }; // seconds of 45 or more, as the assignment asks
type Bible = { look: Look; references: Reference[] };
type Look = { style: string; mood: string; camera: string };
type Reference = { id: ReferenceId; name: string; description: string };

type Storyboard = { opening: Keyframe; segments: Segment[] }; // segment 1 opens on the keyframe, each later one on the segment before it
type Keyframe = { id: KeyframeId; description: string; shows: ReferenceId[] };
type Segment = {
  id: SegmentId;
  action: string;
  camera: string;
  sound: string;
  lines: Line[]; // spoken words, kept apart so that no instruction stands next to a quote
  shows: ReferenceId[];
  seconds: number;
  continues?: { take: number }; // the take of the segment before that it continues; absent, the selected take
};
type Line = { speaker: ReferenceId; text: string };

type Takes = Record<ReferenceId | KeyframeId | SegmentId, number>; // absent means take 0
```

The writer, one structured LLM call that is itself a step, drafts the description from the idea. Its schema is these types and is checked at the edge. Its rules:

- one continuous take;
- one action per segment, phrased as a continuation of the one before;
- the opening keyframe as a full frame at a clean pose;
- every place as a reference, so the background cannot drift;
- who appears in the keyframe and in each segment;
- what is said as lines, never inside the action;
- segment lengths within the model's limits, near the profile's recommended length.

The person reads and edits the description before paying for anything else. Any edit, whether to text, adding or removing a segment, a retake or selecting an earlier take, is a new version of it.

## From description to steps

`compile(film, strategy, models)` is pure and returns the steps in topological order. Each step has a key, a model, a request and its inputs.

**Continue**, the strategy of the first version (ADR-0012):

| Part                      | Step       | Operation       | Inputs                                                                                                                                  |
| ------------------------- | ---------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| reference r               | `ref:r`    | draw            | none                                                                                                                                    |
| the keyframe              | `key:k0`   | draw            | the `ref` it shows                                                                                                                      |
| segment 1                 | `seg:s1`   | animate         | `key:k0`; the `ref` it shows; by the opening model                                                                                      |
| last frame of a clip      | `frame:s`  | frame (local)   | `seg:s`                                                                                                                                 |
| last seconds of a clip    | `tail:s`   | tail (local)    | `seg:s`, when the profile shows the model the motion before                                                                             |
| their sound               | `sound:s`  | sound (local)   | `seg:s`, with the tail, when the model hears the sound before                                                                           |
| segment i > 1             | `seg:s(i)` | animate         | by the continuing model: `frame:s(i-1)` when it opens on a frame; `tail:s(i-1)` and `sound:s(i-1)` when used; the `ref` it shows        |
| segment i remade in place | `seg:s(i)` | animate         | as above, and the `frame` of the take `s(i+1)` continues, to end on; by the opening model when the continuing one cannot end on a frame |
| the film                  | `film`     | compose (local) | every `seg`, in order                                                                                                                   |
| its judgement             | `judge`    | judge (local)   | `film`; the measure rule and the profile's thresholds in its request                                                                    |
| its debug film            | `debug`    | draw (local)    | `film` and `judge`, when the profile asks for one                                                                                       |

```
ref ─► K0 ─► S1 ─► frame ─► S2 ─► frame ─► S3 ─► film
              └──► tail ───┘└──► tail ───┘
```

Each segment depends on the one before it, so segments are made one after another, and a fix makes again every segment after the one fixed, unless it is remade in place: the next segment then continues the take it continued before, whose clip, last frame and tail stay in the steps, and the remade take ends on that last frame (ADR-0012, amended). A revision that makes that earlier take anew, by rewriting its part or anything before it, releases it: the next segment continues the selected take, so the part is made once, with every part after it. Anchors (a keyframe at every seam) were tried and dropped; `investigate.md` §8 has the evidence. Native extend returns as a continuing model (ADR-0012, amended): it extends the tail before, and its clip opens with a 1.625 s repeat of it, which the composer drops. A clip's last frame, tail and sound are steps only when a request uses them.

A request names its inputs by key. At dispatch the flow substitutes the files the inputs made, and the model builds the endpoint's input:

```ts
type Picture = { aspect: Aspect; height: number }; // pixels; each model names heights its own way

type AnimateRequest = {
  action: string;
  camera: string;
  sound: string;
  lines: { speaker: string; text: string }[];
  look: Look;
  seconds: number;
  first?: StepKey; // the frame the clip opens on, when its model opens on one
  motion?: { clip: StepKey; seconds: number; sound?: StepKey }; // the clip whose motion it continues, and its sound
  last?: StepKey; // the frame it ends on, when the segment after it continues an earlier take
  references: { name: string; image: StepKey }[];
  picture: Picture;
};

type VideoModel = {
  name: string;
  version: number; // part of every key
  operation: 'animate';
  seconds: Range; // the clip lengths it makes
  heights: number[]; // the frame heights it makes natively
  references: number; // how many reference images it takes
  frames: { first: boolean; last: boolean }; // whether it opens on a given frame, and whether it can end on one
  continues: { motion: boolean; sound: boolean; repeats: number }; // whether it takes a motion clip and its sound; seconds of its source it repeats
  price(request: AnimateRequest): Price; // integer micro-dollars by what they pay for (video, motion), reference tokens included
};
// An engine's own model, such as fal's, adds how it builds the endpoint's input and reads the result.
```

## Decisions and scheduling

```ts
decide(command, state): FilmEvent[]          // the person's commands: draft, redraft, revise, render, stop, resolve
next(state, now): { events; work }           // the scheduler: reserves, retries, halts, all in one place
evolve(state, event): FilmState              // applies a fact; decides nothing
```

- **`decide` handles what the person asks for.** It checks a revision's `expectedVersion` and a render's budget.
- **`next` holds every scheduling rule:**
  - which ready steps to send, within concurrency and budget;
  - when a failed step is tried again;
  - when the render halts.

  **Retries count per run.** Every draft, redraft and render starts a run, and the facts of a step record the run it was tried in:
  - a transient failure is tried again after a backoff, up to a limit counted within the current run;
  - a step that failed transiently or broke locally (the compose, say) in an earlier run is tried again by the next one;
  - a refusal waits for the person, whatever run comes next.

  Its events reserve money (`step-sending`) or halt the render. Its work is to send, poll or make a local step.

- **What the engine and the codec report is recorded directly as facts:** submitted, made, failed. Observations are not decisions, so they do not pass through `decide`.
- **Two commands settle what a run cannot:**
  - `redraft` starts the writer again on its next take, with a budget, when a draft did not come (an answer outside the schema, or a failure for good). The step gets a new key, so a new seed.
  - `resolve` settles an unknown outcome as the person found it on the bill: charged, its reservation becomes spent; not charged, it is released. Either way the step may be sent again, as a new attempt.

```ts
type Command =
  | { type: 'draft'; idea: Idea; profile: ProfileName; budget: Micros } // the writer runs under its own small budget
  | { type: 'redraft'; budget: Micros } // the writer's next take, while the film is still drafting
  | { type: 'revise'; description: Description; expectedVersion: number } // the description's version it was made from
  | { type: 'render'; budget: Micros; until: 'film' | 'keyframes' }
  | { type: 'stop' }
  | { type: 'resolve'; key: Key; charged: boolean };

type FilmEvent =
  | { type: 'film-started'; data: { idea: Idea; profile: ProfileName; budget: Micros } }
  | { type: 'redraft-started'; data: { budget: Micros; take: number } }
  | { type: 'drafted'; data: { description: Description } }
  | { type: 'revised'; data: { description: Description; affects: StepKey[]; quote: Quote } }
  | { type: 'render-started'; data: { budget: Micros; until: 'film' | 'keyframes' } }
  | { type: 'render-ended'; data: { outcome: 'complete' | 'blocked' } }
  | {
      type: 'step-sending';
      data: { step: PaidStep; attempt: number; reserved: Micros; at: string };
    } // the step as sent, to poll and audit
  | { type: 'step-submitted'; data: { key: Key; attempt: number; requestId: string } }
  | { type: 'step-made'; data: { key: Key; attempt: number; output: Output; cost: Micros } }
  | {
      type: 'step-failed';
      data: {
        key: Key;
        attempt: number;
        kind: 'transient' | 'refused' | 'broken';
        reason: Reason;
        cost: Micros;
      };
    }
  | { type: 'step-unknown'; data: { key: Key; attempt: number; reason: Reason } } // the POST's outcome cannot be confirmed
  | { type: 'step-resolved'; data: { key: Key; attempt: number; charged: boolean; cost: Micros } }
  | { type: 'render-halted'; data: { reason: 'budget' | 'stopped'; needs?: Micros } };

type Work =
  | { do: 'send'; step: Step; attempt: number } // only after its step-sending is stored
  | { do: 'poll'; step: Step; requestId: string }
  | { do: 'make'; step: Step; attempt: number }; // local: frame, compose
```

**A step's state is read from its events:**

| State     | From                                                       | Next                                                   |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| waiting   | derived: an input has no output                            | ready                                                  |
| ready     | derived: inputs made, no event                             | sending, if `next` reserves it                         |
| sending   | `step-sending`                                             | submitted, refused, or unknown                         |
| unknown   | `step-unknown`, or a previous flow's sending without an id | held with its reservation until the person resolves it |
| resolved  | `step-resolved`                                            | sending again, as a new attempt                        |
| submitted | `step-submitted`                                           | made or failed                                         |
| failed    | `step-failed`: transient                                   | sending again after a backoff, up to a limit per run   |
| failed    | `step-failed`: broken                                      | sending or making again in the next run                |
| failed    | `step-failed`: refused                                     | nothing: the person revises or retakes, a new key      |
| made      | `step-made`                                                | final                                                  |

When nothing is in flight, ready or due for a retry, `next` records `render-ended`: complete, or blocked by what is held, refused or broken. The view shows which.

## The flow

```ts
draft(idea, profile, stages, { budget, signal, options }): Render
redraft(film, stages, { budget, signal, options }): Render
render(film, stages, { budget, until, signal, options }): Render
resume(film, stages, { signal, options }): Render // Render is an AsyncIterable<FilmEvent>, iterated once
```

- **The flow is the only imperative loop.** It runs `next`, yields its events, performs its work through the stages, yields what they report, and evolves its state.
- **The stages say how each kind of step is made.** The app builds the table, keyed by step kind, from its engine, codec and assets:
  - a generated stage (writer, reference, keyframe, segment) is an engine, the assets its result is kept in, and how the result is read: the writer's answer against the description's schema, a picture as it is, a clip probed;
  - the composed stages are local: the join (film), the measures and verdicts (judge), the debug film (debug).

  The flow knows no step kind: each stage owns its behaviour.

- **Write-ahead, with its discipline.** A script confirmed that an async generator resumes only when its consumer pulls, while promises already in flight keep running. So:
  - a paid request starts only in the generator's body, right after the yield of its `step-sending`;
  - promises in flight only return results, which come back through the body;
  - the consumer stores each event before pulling the next one, with no read-ahead and no concurrent `next()`; a buffering stream adapter, an unawaited store or a second reader each break this.

  A test with a slow consumer pins the contract: no request is sent while its event is unstored.

- **Parallel work, ordered events.** Independent steps run at once. Their results come back one at a time, so events have one order.
- **Restart.** The API rebuilds the state from history and starts the flow. Submitted requests are polled by their id; a sending without an id is held as unknown.
- **Stop or revise during a render.** The API aborts the flow, stores the revision and starts it again. Submitted requests stay in history and are polled by the new flow.
- **Progress is a signal, not an event.** Queue positions and logs are published for the person, never stored.

## Paying at most once

| Moment                                                               | What protects the money                                                                             |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Before the POST                                                      | `step-sending` with the reservation is stored; the budget sees it                                   |
| The POST                                                             | sent once, as a plain request without the client's automatic retry, with fallback routing off       |
| 2xx with a request id                                                | `step-submitted`; polled by that id, also after a restart                                           |
| 400, 401, 403, 404, 413, 422                                         | `step-failed: refused`; not accepted. A 422 may still be charged, so its reservation counts as cost |
| Timeout, reset, any other status, or a crash before the id is stored | `step-unknown`: the reservation holds and nothing is resent until the person resolves it            |
| A 5xx during execution                                               | not billed; `step-failed: transient`, retried as a new attempt                                      |
| Result                                                               | stored in assets, then `step-made`; storing by content makes a repeat harmless                      |

## Quality

- **Requests are deterministic.**
  - The seed comes from the key, and every model a profile uses takes a seed.
  - Prompt expansion is off, including extend's `enable_prompt_expansion`, which defaults to on.
  - Fallback routing is off.
  - The model pins endpoint and resolution.
- **The composer measures the film and shows the measures as flags (ADR-0013):**
  - per frame: the camera's velocity, the subject's speed against it, what motion cannot explain, the change of the picture, its detail, the sound's level and its level in each octave band;
  - per seam: the step of the half-second mean speed, a snap, a one-frame pop, a dip of the sound, a step of its level up or down, a change of the sound's texture (the shape of its spectrum), a step of detail;
  - per part: skipped frames, doubled frames (a frame that repeats the one before, a lower cadence, kept apart from skips and pops), how much the camera's speed swings, and whether its bed of sound (its quietest frames) lies far below the other parts'.

  Each is judged against what the same film does inside its parts, with a floor for still shots, and the thresholds are calibrated once against a person's labels of real seams.

- **Retries are automatic only for transient failures,** up to a limit per run. A retake is the person's decision, made with the flags in front of them.
- **Automatic retakes and best of k wait for the measures to be calibrated on real clips** (ADR-0009).

## The composer

The composer joins the selected clips of the film into one video through the codec:

1. It normalises each clip once: fps, pixel format, colour tags, timebase, and every clip cropped in the middle to the frame they share.
2. It keeps every clip whole, past the length asked for (H3 makes up to 0.7 s more).
3. It drops what each continuation repeats, as the request says clip by clip: the first frame it opened on, or the seconds its model declares it repeats (1.625 s for extend).
4. It lays each clip's sound on its picture's timeline. A clip's sound ends 15-28 ms before its picture, so butting the tracks would leave a gap or a jump at every seam.
   - It meets the level of the sound before: a clip's kept sound starts at the level the clip before ends on, measured over half a second on each side, and returns linearly to its own over a second. The gain is at most 6 dB, so a line that opens on the seam is not pushed down far; a gain under 1 dB, or a side below -60 dB, is left alone. Nothing is cut or crossfaded, so the voices stay in sync.
5. As a step of its own, the judge measures the joined film and judges every seam and part (see Quality), by the thresholds of the profile, which are in its key. The verdicts are its output; the measures per frame are an asset next to them. New thresholds judge a film again without joining it again.
6. It encodes once. The output carries the frame where each segment starts.
7. When the profile asks for one, a step of its own draws a debug film: the film with a panel of the measures under it and every seam framed by its verdict.

## Revisions and what they cost

```ts
const film = Film.replay(history, profile);
const revision = film.revise(description, expectedVersion);
revision.affects; // the steps whose keys changed
revision.quote; // their price, before anything is applied
revision.events; // what the API stores to apply it
```

The screens offer the actions; each one produces a new description:

- rewrite;
- redraw;
- retake (the next take of a part), in place or with every part after it, both priced;
- select an earlier take;
- insert a segment;
- remove a segment.

What it makes again follows from the keys:

| Change                      | Made again (continue)                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Retake or rewrite segment i | S(i) and every segment after it                                                       |
| Remake segment i in place   | S(i) alone, ending on the frame S(i+1) opens on                                       |
| Redraw the keyframe         | K0 and every segment                                                                  |
| Insert a segment after i    | the new segment and every segment after it                                            |
| Remove segment i            | every segment after it                                                                |
| Edit a reference            | its drawing; the keyframe, if it shows it; every segment from the first that shows it |
| Select an earlier take      | nothing, if what was made from that take still exists                                 |

A fix costs more the earlier its segment is, and its quote shows the whole tail.

## Money

- **Prices come from the models** in integer micro-dollars. On H3 Max the first and end frames count toward the 4,096 included reference tokens, so the model's price counts tokens. Unit prices can be refreshed from fal's pricing API.
- **A quote has two lines:**
  - the certain price of the missing steps, with what it pays for: the writer, the pictures, seconds of video and the motion segments are shown, each part given by the model that prices it (`paysFor`);
  - an allowance for retakes, stated as an assumption: about one retake in three parts, until real runs measure it.
- **Reservations and spend are folded from events, never counted.** For every real run, what was quoted is compared with what fal billed; that comparison gives the README its cost of a minute.

## Data formats

- **A library event is `{ type, data }`:** a fact with everything `evolve` needs, values JSON-safe and exact:
  - money in integer micro-dollars;
  - time in ISO-8601 UTC;
  - durations in integer milliseconds or frames;
  - files as asset hashes, never URLs.
- **The API adds its envelope:** stream, version, id, recorded time.
- **The API computes `view(state)` and the quotes of revisions.** It sends the view to the browser and pushes updates over SSE, so the person watches a render as it happens. The browser shows; it does not run the model.
- **A revision carries `expectedVersion`: the version of the description it was made from.**
  - The description's version counts its `drafted` and `revised` events, and the view shows it. Render events leave it as it is, so a revision priced during a render is applied.
  - A revision made from an older description is refused as stale, with a fresh quote against the description as it is now.
  - A render goes on with the new description: requests already sent finish and are paid, and the budget still caps spending.
- **Stored events are never rewritten.** Upcasting old formats arrives the first time a stored format changes.

## The library and the API

```ts
const engine = new FalEngine({ credentials }); // generation
const codec = new FfmpegCodec(); // decode, measure, encode
const assets = new DiskAssets(directory); // where files live; the API may give another implementation
const stages: Stages = {
  writer: writing(engine, assets),
  reference: drawing(engine, assets),
  keyframe: drawing(engine, assets),
  segment: animating(engine, assets, codec),
  frame: framing(codec, assets),
  tail: framing(codec, assets),
  sound: framing(codec, assets),
  film: composing(codec, assets),
  judge: judging(codec, assets),
  debug: debugging(codec, assets),
};

const history = await events.load(id);
let film = Film.replay(history, profile); // an immutable aggregate: quote, revise, view

for await (const event of render(film, stages, { budget, until: 'keyframes', signal })) {
  await events.append(id, film.state.version, [event]); // the render goes on only after this
  film = film.apply(event);
  stream.publish(id, film.view());
}
```

| The library (`@long-video/studio`)                                     | The API                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The description and its revisions, continuing, keys, the quote, `view` | Stores events per film with an expected version                      |
| `decide`, `next`, `evolve`                                             | Rebuilds films from events; serves views, quotes and the SSE stream  |
| The engine (fal), the codec (ffmpeg), the composer, the flow           | Resumes unfinished renders on start; stops and restarts on revision  |
| Depends on the stages, which the app builds                            | Serves HTTP and files; validates commands with the library's schemas |

## Left out of the first version

ADR-0009 lists what the first version does without, and where each would plug in:

- a workflow engine and a job queue;
- a DI container;
- several API instances;
- auth and hosting;
- webhooks;
- searching fal for an unknown request;
- automatic retakes and best of k;
- native extend, rejected by the seam study (ADR-0012);
- an agentic planner;
- an LLM or VLM judge;
- identity embeddings;
- the model in the browser;
- upcasters;
- sweeping unused outputs.

None of them changes the model.

## The first slice

The order that delivers every line of the assignment first:

1. **The writer.** Idea to description, checked by its schema, edited by the person as text, tried on 5 ideas.
2. **Continuing, keys and models.** The quote: the certain price and the stated retake allowance.
3. **The flow.**
   - Reserve, POST once, store the id, poll, download, made.
   - Halt on the budget; hold the unknown; stop at keyframes when asked.
4. **The composer:** normalise and crop, keep clips whole, drop what a continuation repeats, sound on the picture's timeline, measures, encode once.
5. **A small API and one page.**
   - The idea, then the storyboard with its quote, then the opening frame, then the render with each part's state, then the film with its seams judged.
   - On every part: retake or edit, priced before applying.
6. **Tests:**
   - decisions given/when/then;
   - `compile` and incremental-equals-from-scratch;
   - budget and restart on a fake engine;
   - the slow consumer;
   - one ffmpeg scenario from idea to film.
7. **Real runs:** the checks of cents, then a smoke run, then the first film, then the other two with a recording of one fix.

The README with the measured cost of a minute, the trade-offs, and "before production" from ADR-0009 closes the slice.

## Open questions

- **The writer:** which LLM through fal's `openrouter/router` and the exact prompt. Settled first, by running it on 5 ideas, for cents.
- **Settled by the small test after the change to continuing:**
  - whether a segment needs the motion clip before it, or its last frame is enough;
  - 5 s or 10 s segments;
  - whether a prompt for a smooth camera removes the swing of its speed inside a part;
  - a line spoken across a seam.
- **Settled by the big test:** identity after six or more segments.
- **The keyframe's model:** an edit model with a seed, chosen by looking at the first opening frames.
- **Unverified, checked with runs of cents:**
  - Does H3 reproduce a clip from the same seed?
  - Does the key read fal's billing events, for the real cost of a request?
- **The submission:** where the finished videos live beside the repository link.
- **The screens:** `investigate.md` §7 lists the patterns found; the flow is agreed with the web slice.

## Known gaps

A review of the first implementation found these. Settled with the API: a render refuses a second iteration, which would send again; retries count per run; `redraft` and `resolve` free a film stuck in drafting and a reservation held by an unknown outcome. Still open:

- **The stop-point test can't see a resend after a restart,** because the stand-in numbers attempts itself. It should count POSTs per key against `step-sending` events.
- **Identical references share a key** and reserve once per reference for one request.
- **The clock leaves one abort listener per sleep,** and asset writes are not atomic.
- **The engine cannot say that nothing was sent,** for an upload that fails before the POST.
