# long-video

**One idea in, one continuous long video out.** Video models make 5-15 s at a time. long-video plans a film as one continuous take, makes its parts on fal with MiniMax H3, each part continuing the one before, and joins them so the seams do not show. The person sees the price before every step and fixes one part without paying for the whole film again.

[Films](#films) · [Run it](#run-it) · [How it works](#how-it-works) · [Product logic](#product-logic) · [Trade-offs](#trade-offs-made-on-purpose) · [Cost of a minute](#cost-of-a-minute) · [What the films showed](#what-the-films-showed) · [Before production](#before-production)

## Films

Every film below was made by the app from the idea shown, and nothing was edited outside it. Where the storyboard was edited before the film was made (in the app's editor or through its API, which the editor uses), the table says so. Each film's debug version, every seam with its measures drawn over the picture, is made by the app beside it.

| Film                                                                                                                            | Length  | Parts | Profile            | Spent   | Idea to film |
| ------------------------------------------------------------------------------------------------------------------------------- | ------- | ----- | ------------------ | ------- | ------------ |
| **The ride.** A father and his daughter ride Icelandic horses along a black beach to the glacier lagoon where he met her mother | 67.5 s  | 7     | `film-extend`      | $5.343  | 13 min 15 s  |
| **Paper boats.** Two kids race paper boats down a rain-filled gutter until both tumble into a puddle                            | 65.4 s  | 7     | `film-extend-480p` | $3.331  | 7 min 44 s   |
| **The canoe.** A grandmother and her grandson paddle through the mist to the island where her husband proposed fifty years ago  | 186.5 s | 12    | `film-extend`      | $14.616 | 30 min 38 s  |

The ride's storyboard was edited before it was made: a canter, a camera that keeps its side through the ford, and five more lines. Its sound was levelled after the fact, by joining the same clips again for free. The canoe is the three-minute attempt, one chain of twelve 15 s continuations with a storyboard rewritten by hand; its 30 minutes include a ten-minute network outage. Its faces and its boat hold for all three minutes, and it shows every limit listed under [What the films showed](#what-the-films-showed): the model cuts to another angle about once in 17 s, detail fades after the fourth part, and the cast's descriptions were read aloud, a fault found in this film and fixed since. A second take in eighteen 10 s parts ($14.41) cut as often, lost more detail along the longer chain and echoed its lines, so the first is shown. Three minutes on one chain is what shots are for.

[![The ride](https://img.youtube.com/vi/h_TXR7hCRbw/hqdefault.jpg)](https://youtu.be/h_TXR7hCRbw) [![The canoe](https://img.youtube.com/vi/Xt0JPZIxdPs/hqdefault.jpg)](https://youtu.be/Xt0JPZIxdPs)

"Spent" includes the writer, the look and every retake. "Idea to film" runs from the idea to the last change, the person's reading of the storyboard included.

## Run it

### With Docker

```sh
echo 'FAL_KEY=your-fal-key' > .env
docker compose up --build
```

Open `http://localhost:8080`. The API runs with ffmpeg in one container, the built app is served by Caddy in another, and films live in the `data` volume, so they survive a restart and a render in progress resumes after one.

To look around for free, `FAKE=1 docker compose up --build` runs the API on a stand-in engine that makes synthetic clips with ffmpeg. Every flow works, no request reaches fal, and its films are kept apart from real ones.

### Locally, without Docker

You need Node 24 and pnpm 11 (pinned in `package.json`) and ffmpeg on the `PATH`.

```sh
pnpm install
pnpm dev:api        # the API on http://localhost:8787, with FAL_KEY from .env
pnpm dev:web        # the app on http://localhost:5173
```

`pnpm dev:api:fake` runs the API on the stand-in instead. `http://localhost:5173/?fixtures` shows every screen and state from design fixtures, without the API.

### Settings

| Variable           | Default | What it does                                                                 |
| ------------------ | ------- | ---------------------------------------------------------------------------- |
| `FAL_KEY`          |         | The fal key; required unless the API runs on the stand-in                    |
| `FAKE`             |         | With Docker, `1` runs the API on the stand-in                                |
| `WEB_PORT`         | `8080`  | With Docker, the port the app is served on                                   |
| `PORT`             | `8787`  | Locally, the API's port                                                      |
| `DATA_DIR`         | `.data` | Locally, where events (SQLite) and media live; `.data/fake` on the stand-in  |
| `DEBUG_FILM_WIDTH` | `0`     | When above 0, every film also gets a debug film this wide, with its measures |
| `LOG_LEVEL`        | `info`  | The API's log level                                                          |

## How it works

1. **The idea.** The person writes a sentence or two and picks a length, an aspect and a profile. The draft is priced on its button before it runs.
2. **The description.** One structured call to a writer (`anthropic/claude-sonnet-5` through fal's OpenRouter route) drafts the film's bible and storyboard:
   - the look: style, mood and camera;
   - the cast and the places, each a reference;
   - an opening frame and beats, each with its action, camera, sound, length and lines.
3. **Reading and editing.** The person reads the storyboard as text and edits it. Every change shows what it affects and what it costs before anything is made. The plan is the cheapest place to fix a film.
4. **The look.** The references are drawn with FLUX.2 Flash and the opening frame with FLUX.2 Flash edit, both with a seed. Every part continues from them, so a wrong face is caught here, not after the film.
5. **The film, part after part.** The first part opens on the opening frame (H3 Max reference-to-video). Every later part continues the clip before it (H3 Max extend), so motion, light and sound go on rather than restart. A budget caps the render; it stops before it would spend more.
6. **The join.** The composer drops the second and a half each continuation repeats, lays each part's sound on its picture's timeline and crops every part to the frame they share. Then it measures every seam against what the film does inside its parts: the camera's and the subject's speed steps, a snap, a one-frame pop, a dip or change in the sound, a step of detail. A seam that fails is marked on the timeline.
7. **Fixes.** The person selects a part or a seam and remakes it, priced, with every take kept.

**Why it is built this way.** A film is a build keyed by its inputs ([ADR-0001](docs/adr/0001-a-film-is-a-build.md)): a step is identified by everything it is made from, so invalidation, quotes, resuming and history follow from one rule. Every fact, a request about to be sent included, is an event stored before anything acts on it ([ADR-0005](docs/adr/0005-decider-and-flow.md), [ADR-0006](docs/adr/0006-paying-at-most-once.md)), so a restart resumes instead of repeating, and money is never spent twice. The library in `packages/studio` holds the model and its rules as pure functions; the API stores the events in SQLite, serves views, quotes and an event stream, and resumes renders after a restart; the web shows what the API serves ([ARCHITECTURE.md](ARCHITECTURE.md)).

**Why these models.** MiniMax H3 is the series the assignment recommends, and its Max models were compared on real clips ([investigate.md §8](docs/investigate.md)):

- keyframes drawn ahead and animated between (the classic way) made the camera jerk at every seam, or redrew the subject's pose there;
- reference-to-video from the last frame passed the measures, but each part is redrawn, so its light, texture and sound restarted at every seam, which a person saw;
- native extend goes on with the same video; its seams were the only ones a person liked ([ADR-0012](docs/adr/0012-each-part-continues-the-one-before-it.md)).

So films continue by extend, and reference-to-video opens a film and remakes a part in place, since it can start and end on given frames. Profiles choose models by purpose ([ADR-0010](docs/adr/0010-profiles-by-purpose.md)): `film-extend` at 768p for finished films, `film-extend-480p` to see a story at five eighths of the price, `smoke` for a small real film through every step, and eval profiles to compare models.

## Product logic

**What a generation costs, and how the person knows before it starts.** Every action carries its price on its button: drafting, drawing the look, making the film, remaking a part. The price is computed from the plan before anything runs. A render takes a budget, reserves each request before sending it and stops before it would spend more; spent, reserved and the cap are shown while it runs. On the first film through the API the render spent exactly its quote ([investigate.md §9](docs/investigate.md)).

**What happens if a part fails or comes out badly.**

- A part that fails holds back only what depends on it: the parts after it wait, everything else finishes, and the film says which part needs the person ("S3 needs you; S4 to S5 wait for it").
- A request whose outcome is unknown (sent, then the connection lost) is held for the person and never sent again, so it cannot be paid twice.
- A part that comes out badly is caught by the seam measures or by eye, and is fixed alone.

**Fixing without regenerating everything.**

- A part is remade in place, so only it is made again and the parts after it keep their takes, or remade with every part after it. Both are priced before the person chooses.
- An edit to the storyboard remakes exactly the steps that depend on what changed; the quote lists them.
- Every take stays, and going back to an earlier one costs nothing.

## Trade-offs made on purpose

- **Parts are made one after another, not in parallel.** Each continues the clip before it, so a minute takes longer: a minute of film took 7-13 minutes from idea to film, most of it waiting for parts made one after another.
- **Extend, flaws and all.** It skips about one frame a second, more along a chain, does not always speak a scripted line and crops the frame slightly. Its seams are the ones a person liked, so it is the default; the flaws are measured and flagged, not hidden ([ADR-0012](docs/adr/0012-each-part-continues-the-one-before-it.md)).
- **A part remade in place is pinned to the frame the next part opens on,** so the seam after it may step in speed. The alternative, remaking the whole tail, is offered and priced.
- **Pixel measures, not an AI judge.** They are cheap and run on every seam, but their thresholds are not yet calibrated against a person's eye, and in a still shot they flag changes too small to see ([ADR-0013](docs/adr/0013-the-composer-measures-every-seam.md)).
- **One structured call drafts the film,** not an agent; the person edits the result.
- **One process for one person, on one machine,** with SQLite for events and files for media. No accounts, queue or webhooks ([ADR-0009](docs/adr/0009-left-out-of-the-first-version.md)).

## Cost of a minute

| Profile            | Measured on the films                                    | By fal's list prices |
| ------------------ | -------------------------------------------------------- | -------------------- |
| `film-extend-480p` | $3.06 and $3.05 a minute (Paper boats, the ride at 480p) | about $3.00          |
| `film-extend`      | $4.75 a minute (the ride, 67.5 s for $5.343)             | about $4.80          |

The measured figures are the API's own accounting, folded from its events, with the writer, the look and every retake included. The fal key cannot read billing events (`403 This API key is not permitted`), and fal's dashboard does not break spend down far enough to match it request by request, so these totals are not reconciled with what fal billed. Every request is reserved and accounted for before it is sent, and a request whose outcome is unknown is counted as charged.

## What the films showed

Each film was checked by hand before it was shown: a frame a second, the frames on both sides of every seam, the sound level in 50 ms windows around every seam, and the speech through a transcription. What extend does along a chain of parts:

- **Detail fades after the second part.** Each continuation is generated from the compressed end of the clip before it. On the 768p ride to the glacier lagoon, the detail measure was 7.5 and 8.3 in the first two parts and 5.1-5.7 in the five after them, about 30 % less, then steady.
- **It cuts where a part asks for another angle.** A part that asks for an orbit or a low close shot gets a hard cut about 1.6 s in, right after the repeat: once in each ride film (29.5 s at 480p, 50.0 s at 768p). Gradual moves along the same side passed.
- **A prompt must hold no line it does not mean spoken.** The cast was first given to a continuation as `Name: description`, the shape of a line of dialogue, and the model read those descriptions aloud. It is now one labelled line, `In the shot: …`, as the camera and the sound are.
- **It hears the end of the clip before it.** A line spoken at the end of one part can come back at the start of the next ("She will want to run" was echoed twice).
- **The sound level steps at some seams.** On the 768p ride, +5 dB and +3 dB at two seams, with a change of timbre. The seam measures looked only for dips, so these passed; the composer now matches the level across a seam and the measures flag a step either way.
- **It sees no images.** In the first smoke film, two children who left the frame came back as two other children. A continuation is now told in words who is in the shot, and the writer keeps the cast in frame; the films after that kept their faces.
- **It runs a little long.** Asked for 3 s, it returns about 3.5 s of new film, so a film runs about 5 % past its storyboard.

## Before production

**Shots, the next change to the model.** Most of what is above has one cause: a long chain of extensions with nothing to return to. A film would be a few shots of 2-3 parts each:

- each shot opens on a frame drawn from the references, made by reference-to-video, as the first part is today; inside a shot, extend continues as now;
- the cut between shots is planned by the writer, a new angle or the next moment, not a seam;
- detail and faces return to the references at every shot instead of fading or drifting over a whole film;
- the angle changes extend cannot make become those planned cuts;
- remaking a part remakes the rest of its shot and nothing after it, so a fix is seamless and costs 1-3 parts, not the rest of the film;
- the price stays the same: reference-to-video and extend cost the same per second at 768p, plus about a cent for each shot's opening frame.

Two smaller changes go with it: the writer places a part's lines early in the part, so the end that the next part hears is free of speech, and the next part's first seconds go to an in-place remake as a second motion reference, so its end flows into what follows.

**Our own cutting and finishing, a cheaper but weaker path.** The composer already crops, drops the repeat and now matches the sound level. More of the same could hide what remains, with ffmpeg and a few open models:

- longer parts: extend takes up to 15 s, so asking for 15 s and cutting the beats ourselves inside a part means fewer seams and fewer generations a minute, and less fading;
- cutting each continuation where it matches best, by searching its first second for the frame nearest the clip before's last, instead of always after 1.625 s;
- filling the frames extend skips (about one a second) by motion interpolation (ffmpeg `minterpolate`, or RIFE);
- evening out a speed step at a seam by retiming a few frames with optical flow;
- matching detail and colour across parts: sharpening the later parts and moving their colour toward the first part's.

These treat symptoms rather than the cause, each costs compute on every film and can add its own artefacts (warped edges, sharpening noise), so they come after shots. Matching the sound level was the one cheap and safe enough to do now.

**The app.** What was judged and kept: two steps with a price each (the look, then the film), one inspector beside the player, remaking a part with a quick edit and both scopes priced, live progress that survives a reload or an API restart. What is next: a simpler first screen (an idea and one button, the profile and budget folded away), a review of the look that points at what to check before paying, a seam review that loops each seam, and the app checked in Safari, Firefox, on a real phone and with a screen reader, where it has not been yet.

What the first version also leaves out on purpose, and where each piece would go ([ADR-0009](docs/adr/0009-left-out-of-the-first-version.md)):

- **Accounts, auth and hosting** beyond one machine.
- **Several API instances,** each taking a lease on a film before running its flow, and a job queue to hand flows to workers.
- **Webhooks** from fal, as a faster path to the facts the flow already polls for.
- **Recovering a request whose outcome is unknown** by searching fal within a time window, instead of asking the person.
- **Automatic retakes and best-of-k** over the seam measures, once their thresholds are calibrated on labelled clips.
- **A judge for identity and story** (a vision model or face embeddings) beside the pixel measures.
- **Reconciling spend with fal's billing** through a key that can read it.
- **Sweeping media** no film's history refers to any more.

## Working on it

Read in this order:

1. [`docs/philosophy.md`](docs/philosophy.md): what we build and the principles behind it.
2. [`docs/model.md`](docs/model.md): the model. The description of a film, how it becomes steps, decisions and scheduling, the flow, paying at most once, revisions and what they cost, the data formats, open questions.
3. [`docs/adr/`](docs/adr/): each agreed decision with its alternatives and consequences.
4. [`docs/investigate.md`](docs/investigate.md): the evidence. The task line by line, what breaks when clips are joined, how products and research do it, what fal offers, what a minute costs, the seam study.
5. [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`TESTING.md`](TESTING.md): how the code is split and how it is tested.

```sh
pnpm check          # format, lint, boundaries, types, tests: what CI runs
```

- **Commits** follow Conventional Commits and are checked by commitlint.
- **Before a commit,** staged files are linted and formatted, and a guard refuses secrets.
- **CI** runs on every pull request: a secrets scan, a size signal and `pnpm check`. A merge into `main` runs the same gate with scenarios shuffled.

The fal key lives in `.env` as `FAL_KEY` and never in git.
