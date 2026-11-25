# Investigation: long video from short generated parts

**Status:** research before the build, November 2026. These are observations and evidence, not the spec. The model we build is `model.md`; the decisions are in `adr/`. Prices and endpoints were read from fal on 2026-11-25 and change often.

## 1. The task, line by line

The assignment is the source of truth. Each line it asks for, and where it is answered:

| The assignment asks                                    | Where it is answered                                                   |
| ------------------------------------------------------ | ---------------------------------------------------------------------- |
| One idea in, a video of 45 s or more out               | `model.md`, "The description"; the writer is an open question          |
| Same characters, style and mood from start to finish   | The bible and its references: ADR-0002; anchors: ADR-0003              |
| Feels like one piece, not a set of random clips        | Chunking strategies and no transitions: ADR-0003; `model.md`, composer |
| How much a generation costs, known before starting     | The quote: ADR-0001; `model.md`, "Money"                               |
| What happens if one part fails or comes out badly      | Failures and the gate: ADR-0005, ADR-0006, ADR-0008                    |
| Fixing something without regenerating everything       | Revisions and their reach: ADR-0001; `model.md`, "Revisions"           |
| A working prototype that is easy to demo               | Section 7 below; the screens are agreed with the web slice             |
| 2-3 finished videos                                    | Open: made with the profile the evals choose                           |
| README: run, how and why, trade-offs, cost of a minute | README, with the first working slice; section 5 below                  |
| A real git history                                     | Conventional commits by slice, checked by commitlint                   |
| MiniMax H3 recommended, other fal models need a reason | Section 4; the default card is an open question                        |
| $150 fal budget                                        | Section 5: what a minute and a test run cost; the split is open        |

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

| Endpoint                              | Price per image                                | Notes                                                |
| ------------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| `fal-ai/flux-2/flash/edit`            | about $0.007 at 912x512 ($0.005 per megapixel) | Each side 512-2048                                   |
| `fal-ai/minimax/image-01`             | $0.01                                          | Text to image, or one subject image; not a full edit |
| `bytedance/seedream/v5/flash/edit`    | $0.027                                         | At least 921,600 pixels                              |
| `fal-ai/bytedance/seedream/v4.5/edit` | $0.04                                          | At least 2560x1440                                   |
| `fal-ai/flux-pro/kontext`             | $0.04                                          |                                                      |
| `fal-ai/nano-banana/edit`             | $0.04                                          |                                                      |
| `fal-ai/nano-banana-2/edit`           | $0.08                                          |                                                      |
| `minimax/h3-image/edit`               | Token-priced, about $0.033 by one example      | Up to 16 references                                  |

**Utilities.** fal's ffmpeg API covers `extract-frame`, `merge-videos` and `compose`. `merge-videos` silently converts to the lowest input fps. Frame interpolation is `fal-ai/rife` and `fal-ai/film`, at $0.0013 per compute second. There is no endpoint that colour-matches video to a reference.

**`@fal-ai/client` 1.11 and the platform:**

- **Durable queue.**
  - `queue.submit` returns a `request_id`. Status and result can be read later, from another process, by that id.
  - Requests are never dropped, and runner failures are re-queued by fal.
- **Duplicate submissions.** `queue.submit` retries on its own and can replay a POST after a transport failure, creating a duplicate, billed job (fal-js#238). Store the id at once, and after a crash poll; never resubmit.
- **Billing.** 5xx failures and queue time are never billed. A content-policy refusal is HTTP 422 `content_policy_violation` and is not retryable; whether it is billed is unverified.
- **Pricing and spend APIs.**
  - `GET /v1/models/pricing` gives unit prices; `POST /v1/models/pricing/estimate` estimates.
  - `GET /v1/models/billing-events?request_id=` gives the real cost of one request. It needs a key with billing scope.
  - Cost is not in the response body.
- **Request history.** `GET /v1/models/requests/by-endpoint` lists finished requests by endpoint, time window, status or `request_id`, with their input and output. It has no filter by tag, and it does not list requests still running.
- **Outputs.** Request inputs and outputs are kept 90 days. CDN files follow the account setting and were promised only "at least 7 days" before, so we download every output at once.
- **Concurrency.** A new account runs 2 requests at once, rising with spend; queued requests do not count. Webhooks need a public address and are redelivered, so a handler must be idempotent.

## 5. What a minute and a test run cost

A minute of film with anchors: 6 segments of 10 s and 9 drawn images (2 references, 7 keyframes) at $0.04, plus one LLM call for the writer.

| Video card at 768p                     | Clips      | One clean run | With 30 % retakes |
| -------------------------------------- | ---------- | ------------- | ----------------- |
| H3 Max reference-to-video              | 60 x $0.08 | $5.18         | $6.62             |
| Official H3 image-to-video             | 60 x $0.06 | $3.98         | $5.06             |
| H3 Max Turbo image-to-video            | 60 x $0.04 | $2.78         | $3.50             |
| H3 Max Turbo extend (chain of extends) | 60 x $0.04 | $2.78         | $3.50             |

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

**The real saving for test runs is length.** H3 Max takes segments from 0.92 s and extend from 0.71 s.

- A smoke run that exercises every kind of step on the production endpoints costs about $0.10-0.25: 4 cheap images, two segments of about 1 s at 480p, one extend.
- Hypotheses are decided at 768p with full segments, since that is what the films ship in.
- Scenario tests run on a fake engine and cost nothing.

## 6. Hypotheses we test

Each hypothesis is a profile, a configuration of the same library. It is decided by the numbers, then by watching.

| #   | Hypothesis                                                                                                     | Measured by                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| H1  | Anchors (keyframes first, first+last-frame clips) keep identity and colour stable over 60 s better than extend | Colour and exposure drift across the film; identity similarity to the bible; watching |
| H2  | Extend gives smoother motion at seams than anchors                                                             | Seam difference spike relative to in-clip baseline; `scdet`; freezes                  |
| H3  | H3 Max reference-to-video meets its first and end frames closer than official H3 image-to-video                | SSIM of the first and last frame against the anchors                                  |
| H4  | Fewer, longer segments (15 s) beat more, shorter ones (6-10 s)                                                 | Seam scores, in-clip drift, doubtful rate, cost                                       |
| H5  | Prompt expansion off keeps the camera language consistent                                                      | Watching; camera motion across seams                                                  |
| H6  | Native audio with seam crossfades is acceptable; one soundtrack over the cut is better                         | Watching and listening                                                                |
| H7  | A colour gain ramp at seams removes visible jumps without new artifacts                                        | Colour distance at seams before and after                                             |
| H8  | One retake in three parts is enough for a watchable film                                                       | Doubtful rate and retake count per film                                               |

Checks before the evals, each a smoke run of cents:

- Does H3 reproduce a clip from the same seed?
- Is the repeated head of an extend billed?
- Is a 422 refusal billed?
- Does the key reach fal's platform API?

## 7. How products present the workflow

**What is standard by now.**

- **A plan reviewed before generation.** LTX, Runway Agent, Flow Agent, HeyGen and OpenArt Director all have one. It is often opt-in: Runway's agent generates automatically by default.
- **A price per step before the click.** Runway's "Ask before generating" mode and HeyGen's approval card show an estimate; Higgsfield puts it on the Generate button.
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
  - [MiniMax H3 model card](https://huggingface.co/MiniMaxAI/MiniMax-H3)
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
