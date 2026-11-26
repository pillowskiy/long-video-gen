# Investigation: long video from short generated parts

**Status:** research before the build, November 2026. These are observations and evidence, not the spec. The model we build is `model.md`; the decisions are in `adr/`. Prices and endpoints were read from fal on 2026-11-25 and change often.

## 1. The task, line by line

The assignment is the source of truth. Each line it asks for, and where it is answered:

| The assignment asks                                    | Where it is answered                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| One idea in, a video of 45 s or more out               | `model.md`, "The description"; `Idea.seconds` is 45 or more           |
| Same characters, style and mood from start to finish   | The bible and its references: ADR-0002; anchors: ADR-0003             |
| Feels like one piece, not a set of random clips        | Anchors and no transitions: ADR-0003; `model.md`, "The composer"      |
| How much a generation costs, known before starting     | The quote: ADR-0001; `model.md`, "Money"                              |
| What happens if one part fails or comes out badly      | Failures and flags: ADR-0005, ADR-0006, ADR-0008                      |
| Fixing something without regenerating everything       | Revisions and their reach: ADR-0001; `model.md`, "Revisions"          |
| A working prototype that is easy to demo               | `model.md`, "The first slice"; section 7 below                        |
| 2-3 finished videos                                    | The `film` profile: ADR-0010; scored on the rubric: ADR-0011          |
| README: run, how and why, trade-offs, cost of a minute | README, closing the first slice; quoted against billed: ADR-0011      |
| What you'd add before production                       | ADR-0009                                                              |
| A real git history                                     | Conventional commits by slice, checked by commitlint                  |
| MiniMax H3 recommended, other fal models need a reason | Section 4; ADR-0010                                                   |
| $150 fal budget; 5 days                                | Section 5; real runs in order of certainty: ADR-0011; the first slice |
| A repository link with the example videos              | Open: where the videos live beside the repository                     |

Beyond the assignment, the owner added: parts join **without transitions**, each part is a plausible continuation of the previous one, and parts can be created, edited and removed one by one.

## 2. What breaks when short clips are joined

Every hosted model is a black box that makes 5-15 s clips. What goes wrong when they are joined, why, and what can be done without training a model:

| Problem                                                                            | Why it happens                                                                                                                       | What helps                                                                                                                                                                   |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Identity drift**: face, hair, clothes change between parts                       | With last-frame chaining, one frame is the only memory of the character; a small or turned face is re-imagined                       | The same reference images on every call; keyframes drawn from the character sheet, not from the previous output; handover frames at clean poses (face visible, unoccluded)   |
| **Colour and exposure drift** that grows over the film                             | Exposure bias: a model conditioned on its own flawed output compounds the flaw. Every hop adds a decode, an extraction and an encode | Bound the depth of any chain; derive keyframes from the bible; one lossless (PNG) handover; per-seam colour gain toward the previous part; one final encode                  |
| **Motion hitch at the seam**: subject slows, stops, restarts                       | One frame carries position, not velocity. Clips ease toward stillness in their last 10-15 %. The handover frame appears twice        | Native extend (conditions on the last second or more); prompts phrased as continuation ("keeps walking at the same pace"); drop the duplicated frame; trim the ease-out tail |
| **Camera discontinuity**: pan flips, zoom jumps                                    | Camera motion is sampled from each prompt independently                                                                              | One camera language for the whole film, repeated verbatim; simple or locked-off moves inside a continuous take                                                               |
| **Scene and light jumps**: background re-imagined, props appear                    | Off-screen state is not in a single frame                                                                                            | Place plates and fixed light words in the bible; each seam described as a full frame (place, light, pose)                                                                    |
| **Narrative wander**: each part looks fine, the story does not move                | No global plan; prompts too ambitious for 5-15 s                                                                                     | Plan first: idea, beats, segments; one action per segment with a start and an end state                                                                                      |
| **First frame is not the conditioning image**: a pop, a settle in the first second | VAE round trip, provider resize or crop, colour-matrix mismatch                                                                      | Send images at the output size and aspect; measure first frame against the intended one; drop or blend the first frames                                                      |
| **Audio resets at every seam**                                                     | Models with native audio (H3 among them) make audio per clip                                                                         | Short audio crossfade at seams, or one soundtrack made over the whole cut                                                                                                    |

Known numbers:

- In the SVI paper's long-video table (50 s to 250 s), subject consistency falls 7 % for Wan 2.1 and 13.7 % for FramePack when chained; aesthetic and imaging quality fall 8-9 points.
- Practitioners report visible drift by the third chained extension and cap chains at two.
- A production long-video system passed 9 of 14 internal cases. Plan for about one retake in three parts.

## 3. How products and research approach it

**Products (2025-2026).** The editable unit is everywhere a shot or a clip. Consistency comes from one of three mechanisms:

1. **A persistent reference**: Kling Elements, Veo ingredients, MiniMax subject reference, LTX Studio elements.
2. **First and last frame keyframes**: Hailuo 02 start-end frame, Luma keyframes, Kling `image_tail`, Pikaframes, Veo first-last-frame.
3. **Native extend with multi-frame context**: Veo extend (last second), Gemini Omni extend (up to 10 s of context), LTX extend, H3 Max extend.

What they show and what they lack:

- **Native extend is not a durable editing primitive.** It needs a provider-held generation (Veo keeps it two days; Luma needs a "completed" generation). Luma's own FAQ says extend and interpolation "occasionally have abrupt transitions".
- **Editing is "regenerate this shot".** LTX Studio regenerates a panel "without touching the rest of the board" and has Retake for a time range inside a shot. Runway Edit Studio previews an edit as an image before generating.
- **Cost is a per-second or per-generation credit rate.** None of the products we checked shows an upfront estimate for a whole project. That is the gap this product fills.

Two landscape changes matter. Sora's API shut down on 2026-09-24. Kling 4 makes up to 30 s per call with per-shot prompts, which means fewer seams.

**Research systems that are closest.** ViMax, MovieAgent, VideoGen-of-Thought, Anim-Director, AniMaker and Captain Cinema all converge on one pipeline:

1. idea
2. script and beats
3. a bible (characters, places)
4. **keyframes first**
5. first+last-frame or reference-to-video clips
6. assembly

Each adds quality control on top:

- **ViMax** and **AniMaker** pick the best of several takes with a judge that sees the neighbouring clips. AniMaker loses 7 % of its score with a single take.
- **StreamingT2V** and **LongLive** show the principle behind anchors: always carry a global anchor (the first chunk, the bible) beside the local context.
- **FramePack** calls the same idea "early-established endpoints".

**Seam engineering.** The ffmpeg practices that matter:

- **Probe everything; never assume fps, aspect or colour tags.** H3 is 24 fps, LTX 25, Wan 16.
- **Normalise every take once** into the same size, fps, pixel format, timebase and colour tags.
- **Extract handover frames as PNG** with an explicit colour matrix. JPEG is lossy and BT.601 only.
- **Trim by frame with the `trim` filter**, never `-ss` with `-c copy`. Drop the duplicated first frame of a continuation.
- **Encode once at the end.**
- **A crossfade of 4-6 frames is a repair** for a low-motion seam, not a transition. An optical-flow bridge (RIFE, FILM) turns a small pop into a micro-morph.
- **ffmpeg has no histogram match.** Per-channel gain and offset from the two frames' statistics, faded out over about 1.5 s, removes a colour jump.

**Measuring a seam cheaply.**

- **SSIM** between the last frame of a part and the first frame of the next, relative to the part's own frame-to-frame baseline.
- **A difference spike or dip** on the joined video (`tblend` + `signalstats`), plus `freezedetect`.
- **`scdet`** to check the seam does not read as a scene cut.
- **`signalstats` over the whole film** for exposure and colour drift.

Identity and style embeddings (ArcFace, DINOv2, CLIP over ONNX) and a VLM judge are the next, more expensive levels. VLMs are weak on fine temporal dynamics, so pixel measures stay responsible for smoothness.

## 4. What fal offers

**MiniMax H3** is Hailuo 03, an open-weight model on fal since 2026-07-31: 24 fps, native audio, 5-15 s. **H3 Max** and **H3 Max Turbo** are fal's post-trained versions of it, part of the H3 series.

| Endpoint                                           | Continuity mechanism                                                                                  | Price per second (768p)      | Notes                                                                                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `minimax/h3/image-to-video`                        | First frame (`image_url`) and/or last frame (`end_image_url`)                                         | $0.06 (480p $0.05, 2K $0.13) | **Defaults to 2K**: always pass `768P`. `prompt_expansion_mode` defaults to `balanced` and rewrites prompts                     |
| `minimax/h3/reference-to-video`                    | Up to 9 reference images, 3 videos, 3 audio                                                           | $0.06                        | First 5 reference images free, then $0.08 each                                                                                  |
| `minimax/h3-max/reference-to-video`                | References plus a first, middle and end frame: "opens exactly" and "ends exactly" on the given images | $0.08                        | 4,096 reference tokens included (a 16:9 768p frame is about 1,008); duration 0.92-15 s, output may run 0.7 s longer             |
| `minimax/h3-max-turbo/image-to-video`              | First and last frame                                                                                  | $0.04 (480p $0.025)          | Duration 0.92-15 s. The Turbo reference-to-video takes no first or end frame                                                    |
| `minimax/h3-max/extend-video`                      | Native extend from the source video's end, with audio continuity                                      | $0.08 (Turbo $0.04)          | `output: continuation` returns only the new part, which starts with a 1.625 s repeat of the source; source up to 60 s and 50 MB |
| `fal-ai/minimax/hailuo-02/standard/image-to-video` | First and last frame                                                                                  | $0.045                       | Previous generation, 6 or 10 s, no 480p; MiniMax documents first and last frame as unsupported at 512p                          |

On fal, H3 has no switch to turn audio off, and the audio is not charged separately. A part's sound is kept or stripped by the composer.

Other continuity-capable endpoints, for later comparison:

- **Kling 4** image-to-video: first and last frame plus 8 middle frames, 3-30 s, $0.157/s at 720p.
- **Seedance 2.5 Flash**: first and last frame, `return_last_frame` gives a clean last frame; about $0.30/s at 720p.
- **LTX-2.3**: extend and retake at $0.10/s. Retake regenerates a time window, a natural seam repair.
- **Veo 3.1 first-last-frame**: Fast $0.10-0.15/s.

**Images for the bible and the keyframes:**

| Endpoint                              | Price per image                                                  | Notes                                                |
| ------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------- |
| `fal-ai/flux-2/flash/edit`            | $0.005 per megapixel of input and output; inputs resized to 1 MP | Each side 512-2048; takes a seed                     |
| `fal-ai/minimax/image-01`             | $0.01                                                            | Text to image, or one subject image; not a full edit |
| `bytedance/seedream/v5/flash/edit`    | $0.027                                                           | At least 921,600 pixels; **no seed**                 |
| `fal-ai/bytedance/seedream/v4.5/edit` | $0.04                                                            | At least 2560x1440, or each side 1920-4096           |
| `fal-ai/flux-pro/kontext`             | $0.04                                                            |                                                      |
| `fal-ai/nano-banana/edit`             | $0.04                                                            |                                                      |
| `fal-ai/nano-banana-2/edit`           | $0.08                                                            |                                                      |
| `minimax/h3-image/edit`               | Token-priced, about $0.033 by one example                        | Up to 16 references                                  |

**Utilities.** fal's ffmpeg API covers `extract-frame`, `merge-videos` and `compose`. `merge-videos` silently converts to the lowest input fps. Frame interpolation is `fal-ai/rife` and `fal-ai/film`, at $0.0013 per compute second. There is no endpoint that colour-matches video to a reference.

**`@fal-ai/client` 1.11 and the platform:**

- **Durable queue.**
  - `queue.submit` returns a `request_id`. Status and result can be read later, from another process, by that id.
  - Requests are never dropped, and runner failures are re-queued by fal.
- **Replayed submissions.** `queue.submit` retries on its own and ignores `maxRetries: 0`.
  - On 1.11.0, a timeout, a reset connection or a 504 sends the POST twice, the second time to a backup domain. A stubbed-fetch run confirmed this; fal-js#238 is still open.
  - Whether that creates a billed duplicate job is unverified.
  - A plain POST to `https://queue.fal.run/{endpoint}` returns `request_id` with status, response and cancel URLs, and is retried by no one. `x-app-fal-disable-fallback` stops fal from rerouting a request to another model.
- **Billing.** 5xx failures and queue time are never billed. A content-policy refusal is HTTP 422 `content_policy_violation`, not retryable, and "may still be charged if a runner spent GPU time" (fal FAQ).
- **Pricing and spend APIs.**
  - `GET /v1/models/pricing` gives unit prices; `POST /v1/models/pricing/estimate` estimates.
  - `GET /v1/models/billing-events?request_id=` gives the real cost of one request. It needs a key with billing scope.
  - Cost is not in the response body.
- **Request history.** `GET /v1/models/requests/by-endpoint` lists requests by endpoint, time window (24 h by default), status or `request_id`.
  - Inputs come back only with `expand=payloads` and only while payload storage is on.
  - There is no filter by tag.
  - Whether running requests are listed is undocumented.
- **Extend.** On H3 Max extend, `enable_prompt_expansion` defaults to on. Turbo extend bills "the requested continuation duration, not the original video".
- **Outputs.** Request inputs and outputs are kept 90 days. CDN files follow the account setting and were promised only "at least 7 days" before, so we download every output at once.
- **Concurrency.** A new account runs 2 requests at once, rising with spend; queued requests do not count. Webhooks need a public address and are redelivered, so a handler must be idempotent.

## 5. What a minute and a test run cost

A minute of film with anchors: 6 segments of 10 s, 9 drawn images (2 references, 7 keyframes) and one writer call. Images are priced at an upper bound of $0.04; FLUX 2 Flash costs less.

| Video model at 768p         | Clips      | One clean run | With 30 % retakes |
| --------------------------- | ---------- | ------------- | ----------------- |
| H3 Max reference-to-video   | 60 x $0.08 | $5.18         | $6.62             |
| Official H3 image-to-video  | 60 x $0.06 | $3.98         | $5.06             |
| H3 Max Turbo image-to-video | 60 x $0.04 | $2.78         | $3.50             |

On H3 Max reference-to-video the first and end frames count toward the 4,096 included reference tokens. At 16:9 768p two frames and two square references come to 4,064, so a third reference costs extra ($0.02 per 1,000 tokens).

**The writer costs cents or less.** One structured call drafts the bible and the storyboard: about 3,000 input tokens (rules, schema, idea) and 2,500 output tokens for a minute of film. Prices per token from OpenRouter's public model list, read 2026-11-25; fal's `openrouter/router` bills by tokens, and whether fal adds a margin is unverified.

| Model                          | Input per 1M | Output per 1M | One draft |
| ------------------------------ | ------------ | ------------- | --------- |
| `deepseek/deepseek-v4.1-flash` | $0.05        | $0.20         | $0.0007   |
| `openai/gpt-6-luna`            | $0.10        | $0.50         | $0.0016   |
| `minimax/minimax-m3`           | $0.30        | $1.20         | $0.004    |
| `google/gemini-2.5-flash`      | $0.30        | $2.50         | $0.007    |
| `google/gemini-3.8-flash`      | $0.83        | $4.13         | $0.013    |
| `anthropic/claude-sonnet-5`    | $2.00        | $10.00        | $0.031    |

- **All of them list structured outputs (`response_format`) on OpenRouter.**
- **fal's router page documents no `response_format` field.** Whether its OpenAI-compatible route passes the field through is unverified. Without it, the schema check in the library still refuses a malformed draft, and a retake costs the same fraction of a cent.
- **Reasoning tokens, if enabled, add to the output.**

**480p is a different take, not a cheaper preview of 768p.**

- **It saves little.** Official H3 is $0.05 against $0.06 per second (17 %), H3 Max $0.05 against $0.08 (37 %).
- **It is a separate native mode.** 480p and 768p both generate natively; 768p is the base that 1080p refines.
- **Its keyframes carry less detail.** A keyframe at 480p carries about 2.5 times fewer tokens than at 768p (fal's `(w/32) x (h/32)`), so meeting the first and last frame and keeping faces are likely worse. That is an inference, not measured.

**The real saving for test runs is length.** H3 Max takes segments from 0.92 s.

- **A smoke run** of the anchors path on the production endpoints costs about $0.10-0.25: a fixture description, 4 cheap images, and two segments of about 1 s at 480p. An extend source must be at least 1.625 s, so a later extend smoke needs longer segments.
- **Comparisons** run at 768p on short films, since 768p is what the films ship in.
- **Scenario tests** run on a fake engine and cost nothing.

## 6. Hypotheses and how each is settled

The budget cannot make many comparisons statistically strong. Each question is settled the cheapest way that can settle it.

| Question                                                                              | Settled by                                                         |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Does H3 Max reference-to-video meet its first and end frames closer than official H3? | Short 768p eval films, paired on the same seeds; SSIM at both ends |
| Native audio with crossfades, or one track over the cut?                              | Listening to the first real film                                   |
| Is 10 s the right segment length?                                                     | Watching the first films; the writer can aim elsewhere             |
| Does a colour gain ramp remove visible jumps without new artifacts?                   | Free, on fixtures from real runs                                   |
| Is one retake in three parts the right allowance?                                     | Counted over every real run                                        |
| Does anchors beat chain or extend over a whole film?                                  | Later, when those strategies exist (ADR-0009)                      |

Checks before anything else, each of cents:

- the writer on 5 ideas;
- does H3 reproduce a clip from the same seed;
- what a 422 refusal is billed;
- does the key read billing events.

## 7. How products present the workflow

**What is standard by now.**

- **A plan reviewed before generation.** LTX, Runway Agent, Flow Agent, HeyGen and OpenArt Director all have one. It is often opt-in: Runway's agent generates automatically by default.
- **A price per step before the click.** Runway's "Ask before generating" mode and HeyGen's approval model show an estimate; Higgsfield puts it on the Generate button.
- **A library of characters and places mentioned with @.** Kling, Runway and LTX all keep one.
- **Non-destructive versions.** Flow keeps a history of every version; DaVinci's take selector stacks takes in one slot.

**What no product we found does:**

- **A quote for a whole multi-part film with a reserve for retakes.** Krea shows a cost per node, which is the closest.
- **A seam as something a person can inspect.** Control stops at trim handles and frame chaining.
- **Two takes of a video compared in context.** Runway's before and after covers stills only.
- **A documented automatic retry.** Every retry is manual.

**Patterns that match our model without new concepts:**

| Pattern                                                                  | Where                   | In our model                                       |
| ------------------------------------------------------------------------ | ----------------------- | -------------------------------------------------- |
| Hold the maximum cost and refund the difference; full refund on error    | Runway                  | Reservation at `step-sending`, cost at `step-made` |
| Re-run only the affected nodes, priced per node, nothing runs until "go" | Krea nodes              | Keys and the quote of a revision                   |
| A status per tile; cancel while queued; "Failed, credits refunded"       | Higgsfield              | A step's state from its events                     |
| An error that names the input that caused it and the next action         | Runway                  | `step-failed: refused` with its reason             |
| A cheap still before expensive motion                                    | Runway Edit Studio, LTX | Render `until: 'keyframes'`                        |
| A take stack, with picking an older take costing nothing                 | Flow history, DaVinci   | Takes and `take-selected`                          |
| Several changes run as one batch with one total                          | (proposed)              | One revision with several changes                  |

**What people complain about:**

- **Opaque cost.** "not clear how many credits we used"; "a simple 6 shot storyboard takes 2,610 credits".
- **Paying to fix the tool's mistakes:** "at least 35 % of your credits".
- **Paying for a finished take that is unusable.**
- **Refusals that do not say what is wrong.**
- **Agents that spend without confirmation.**

**The flow these point to:**

1. Idea.
2. Storyboard with its live quote and budget.
3. Keyframes check (optional).
4. Render: parts with their states; spent, reserved and cap; finished parts playable at once.
5. The film with a timeline of parts and keyframes at the seams. A selected part shows its takes and priced actions, and changes collect into one revision.

## 8. Seams on real clips (2026-11-26)

About $5.50 of real runs, priced by our quotes (the key cannot read billing events: `403 This API key is not permitted`). Debug films and their measures are in `docs/evidence/seams/`. Every number below is from those runs; what was not measured is marked.

**How a seam was judged.** The composer's debug prototype measures every frame:

- the camera's velocity (median block motion, sub-pixel);
- the subject's speed against the camera;
- the share of the picture that motion cannot explain;
- the change of the picture, its detail and the sound's level.

A seam is compared with what the same film does inside its parts: the step of the half-second mean speed, a one-frame pop, a dip of the sound, a step of detail. The thresholds are not yet calibrated against a person's eye, and in a still shot they flag changes too small to see.

| Way to continue a part                                                                                                                               | Seams                                                                                                                    | Inside the parts                                                                                                                       | Lines of dialogue                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **Anchors**, keyframes drawn independently (Turbo image-to-video, first and last frame, 3 × 3 s)                                                     | The camera's speed jumps: 0-1 px/frame in one part, 3-6 in the next. A person sees a jerk every 3 s                      | Clean                                                                                                                                  | Not tested                                                                              |
| **Anchors in one shot**: the place drawn as an empty fixed shot, every keyframe drawn into it (framing within 2 px at 576)                           | The camera holds still, but legs and body are redrawn in another phase at the seam: pop 3.6 and 2.4. A person sees jumps | Clean                                                                                                                                  | Not tested                                                                              |
| **Native extend** (H3 Max and Turbo `extend-video`, `output: continuation`)                                                                          | Continuous: the camera's speed steps 0-1 px/frame, sound continuous once laid on the picture's timeline                  | A frame skipped once a second (the camera's motion doubles for one frame), growing along the chain; camera jitter 2-3 × the first part | The quoted line was not spoken: other words came out                                    |
| **Reference-to-video from the last frame** (H3 Max, `image_url` = the previous last frame, the previous 2 s as `reference_video_urls`, bible images) | Passes: camera step 10% against 41% inside, subject 9% against 41%, no dip                                               | No skipped frame; the camera's speed swings 48-79% over half seconds, which a person sees as jerky                                     | The scripted end was spoken, and so were instruction words that stood next to the quote |

**Facts about the clips:**

- **Length.** Asked 1 s, Turbo made 1.625 s; asked 3 s, 3.04 s; asked 5 s, 5.17 s (124 frames). An extend continuation of 5 s comes back as 7.29 s: a 1.625 s repeat of the source's end (its frame 38 matches the source's last frame, SSIM 0.99) and the new footage.
- **Sound is shorter than picture.** Every clip's audio track ends 14.7 ms (5 s parts) or 27.7 ms (extend continuations) before its picture. Butting the tracks leaves 10-25 ms of digital silence or a time jump at each seam. Laying each part's sound on its picture's timeline lines the repeated sound up at 0 ms.
- **Extend crops.** A 1376 × 768 source comes back 1344 × 768, cropped in the middle.
- **Reference-to-video opens near the given frame,** not on it: SSIM 0.95-0.96 against the frame it was given.
- **A reference sound must last 2.0 s or more;** 1.985 s was refused before generation.
- **A motion reference is priced by tokens:** 2 s at 768p is about 12,000 tokens, so about $0.26 per part over the 4,096 included, by fal's table.
- **The place must be a reference.** When keyframes drew the place each in its own way, the background morphed inside a clip.
- **Identity held over 33 s of extend and over two reference-to-video parts,** judged by eye; no automatic measure of a face exists here.

**What it costs per minute at 768p** (fal's prices, not billed amounts):

| Way                                   | 10 s parts | 5 s parts |
| ------------------------------------- | ---------- | --------- |
| Reference-to-video, last frame only   | ~$4.90     | ~$4.95    |
| Reference-to-video with a motion clip | ~$6.35     | ~$7.90    |
| Anchors with keyframes                | ~$5.20     | ~$5.50    |
| Extend                                | ~$4.80     | ~$4.80    |

**Open after these runs:**

- whether the last frame alone, without the motion clip, passes the seams;
- 5 s or 10 s parts;
- identity after six or more parts;
- whether a prompt for a smooth camera removes the speed swing;
- a line of dialogue across a seam, with instructions kept apart from the quote.

## 9. The first film through the API (2026-11-26)

One short film made the way a person makes it: an idea through `POST /api/films`, the draft, a revision that added a line, the look, then the film. The profile was H3 Max reference-to-video at 768p, 3 segments of 4 s, each later segment shown the 2.5 s before it as motion. The film is `.data/small-test/fisherman-film.mp4`, and its debug film sits beside it.

**What held:**

- **The price.** The quote before the render was $1.598 and the render spent exactly that, plus $0.046 for the look, $1.644 in all. What fal billed is only on its dashboard.
- **The line.** It was spoken word for word in its segment, per whisper. Keeping lines in a field of their own stopped instruction words leaking into speech.
- **The time.** The render took 81 s.

**Where the money went:**

| What                                                                         | Cost   | Share |
| ---------------------------------------------------------------------------- | ------ | ----- |
| Video, 3 × 4 s at $0.08/s                                                    | $0.960 | 58 %  |
| Motion clips for S2 and S3, about 15,000 tokens each over the included 4,096 | $0.627 | 38 %  |
| Reference tokens of S1                                                       | $0.011 | 1 %   |
| Four references, the opening keyframe and the writer                         | $0.046 | 3 %   |

A motion clip is a fixed charge per seam, so short segments make it dominate. A minute costs about $9 with 4 s segments and about $6.35 with 10 s ones. Without a motion clip it would cost about $4.90. At 480p a motion clip carries about 2.6 times fewer tokens and a second costs $0.05.

**The writer.** Asked for its JSON on one line, `deepseek/deepseek-v4.1-flash` broke the brackets on 2 of 5 ideas. `anthropic/claude-sonnet-5` broke all 5, and `google/gemini-3.8-flash` was refused with a 422 ("Reasoning is mandatory"). Asked for indented JSON, deepseek gave 5 of 5 at about $0.001 each. fal's queue also takes the router's OpenAI-compatible path, `openrouter/router/openai/v1/chat/completions`, with `response_format: json_schema` or `tools`. It returns a request id, and deepseek obeyed the schema in one check.

**What broke:**

- **Sound.** S1 and S3 carry a sea bed around −40 to −50 dB. S2 has none: between its words the level sits at −57 to −69 dB. The texture of the sound also changes abruptly at each seam. The motion clip was sent only as a video reference. In the run that kept the ambience, its sound was also sent as an audio reference.
- **Doubled frames.** From late S2 through early S3, and again at the end of S3, every other frame barely differs from the one before: a 12 fps cadence inside 24 fps. This had not happened in any earlier film. It also fakes a one-frame pop at seam 2.
- **Swing.** The camera's speed swung 68-225 % over half seconds inside the parts.

## Sources

- **fal model pages and their `llms.txt` schemas:**
  - [minimax/h3](https://fal.ai/models/minimax/h3/image-to-video)
  - [h3-max reference-to-video](https://fal.ai/models/minimax/h3-max/reference-to-video)
  - [h3-max extend-video](https://fal.ai/models/minimax/h3-max/extend-video)
  - [hailuo-02](https://fal.ai/models/fal-ai/minimax/hailuo-02/standard/image-to-video)
  - [H3 Max announcement](https://blog.fal.ai/introducing-h3-max-by-fal/)
- **fal documentation:**
  - [queue](https://fal.ai/docs/documentation/model-apis/inference/queue)
  - [webhooks](https://fal.ai/docs/documentation/model-apis/inference/webhooks)
  - [concurrency](https://fal.ai/docs/documentation/model-apis/concurrency-limits)
  - [pricing API](https://fal.ai/docs/platform-apis/v1/models/pricing)
  - [billing events](https://fal.ai/docs/platform-apis/v1/models/billing-events)
  - [media retention](https://fal.ai/docs/documentation/model-apis/media-expiration)
  - [errors](https://fal.ai/docs/documentation/model-apis/errors)
  - [fal-js#238](https://github.com/fal-ai/fal-js/issues/238)
- **Drift and seams:**
  - [SVI, arXiv 2510.09212](https://arxiv.org/abs/2510.09212)
  - [chaining without the stutter](https://hackernoon.com/how-to-chain-ai-video-clips-into-one-shot-without-the-hidden-stutter-at-every-cut)
  - [extending without the drift](https://hackernoon.com/how-to-extend-an-ai-generated-video-clip-past-its-length-limit-without-the-drift)
  - [FlashI2V, arXiv 2509.25187](https://arxiv.org/abs/2509.25187)
  - [SkyReels-V2](https://github.com/SkyworkAI/SkyReels-V2)
- **Products:**
  - [Veo extend](https://aistudio.google.com/docs/veo)
  - [Luma API](https://docs.lumalabs.ai/docs/video-generation)
  - [Ray3 FAQ](https://lumalabs.ai/learning-hub/ray3-faqs)
  - [Kling extend](https://kling.ai/quickstart/ai-video-extension)
  - [LTX Studio](https://ltx.studio/blog/ltx-storyboard-generator-update)
  - [Runway Edit Studio](https://runway.com/news/introducing-aleph-2-and-edit-studio)
  - [Sora discontinuation](https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation)
- **Research systems:**
  - [ViMax](https://github.com/HKUDS/ViMax)
  - [MovieAgent](https://arxiv.org/abs/2503.07314)
  - [VideoGen-of-Thought](https://arxiv.org/abs/2412.02259)
  - [Anim-Director](https://arxiv.org/abs/2408.09787)
  - [AniMaker](https://arxiv.org/abs/2506.10540)
  - [Captain Cinema](https://arxiv.org/abs/2507.18634)
  - [StreamingT2V](https://arxiv.org/abs/2403.14773)
  - [FramePack](https://arxiv.org/abs/2504.12626)
  - [LongLive](https://arxiv.org/abs/2509.22622)
- **Measures:**
  - [ffmpeg filters](https://ffmpeg.org/ffmpeg-filters.html)
  - [ffmpeg formats (concat)](https://ffmpeg.org/ffmpeg-formats.html)
  - [VBench](https://arxiv.org/abs/2311.17982)
  - [UVE](https://arxiv.org/abs/2503.09949)
- **fal, for test runs and recovery:**
  - [h3-max-turbo image-to-video](https://fal.ai/models/minimax/h3-max-turbo/image-to-video)
  - [requests by endpoint](https://fal.ai/docs/platform-apis/v1/models/requests/by-endpoint)
  - [common parameters](https://fal.ai/docs/documentation/model-apis/common-parameters)
  - [MiniMax H3 model](https://huggingface.co/MiniMaxAI/MiniMax-H3)
  - [MiniMax first and last frame](https://platform.minimax.io/docs/api-reference/video-generation-fl2v.md)
- **Workflow and cost UX:**
  - [Runway Agent](https://help.runwayml.com/hc/en-us/articles/51601639579667-Creating-with-Runway-Agent)
  - [Runway Edit Studio](https://help.runwayml.com/hc/en-us/articles/51683104370451-Creating-with-Edit-Studio)
  - [Runway holds and refunds](https://help.runwayml.com/hc/en-us/articles/55412733862675-Why-do-I-see-a-charge-and-a-refund-for-the-same-generation)
  - [Runway generation errors](https://help.runwayml.com/hc/en-us/articles/32880432736659-Why-am-I-receiving-errors-when-trying-to-generate)
  - [Flow history](https://support.google.com/flow/answer/16935718?hl=en)
  - [Flow credits](https://support.google.com/flow/answer/16526234?hl=en)
  - [Kling element library](https://kling.ai/quickstart/klingai-element-library-3-user-guide)
  - [Higgsfield Popcorn](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-popcorn)
  - [Higgsfield failed generations](https://higgsfield.ai/creator-hub/help-center/troubleshooting/generation-is-stuck-pending-or-failed)
  - [Krea nodes](https://www.krea.ai/docs/user-guide/features/nodes.md)
  - [HeyGen plan review](https://www.heygen.com/en-in/academy/video-agent/review-your-video-agent-plan)
  - [LTX Studio reviews](https://ca.trustpilot.com/review/ltx.studio)
  - [DaVinci take selector](https://jayaretv.com/edit/davinci-resolve-take-selector-explained/)
