# ADR-0010. Profiles by purpose, not one default model

- **Status:** accepted, 2026-11-25; amended the same day after review and verification (image models with a seed; anchors-only smoke; the reference-token limit). Amended 2026-11-27: extend first, and the smoke profile is a small film through extend.
- **Sources:** `docs/investigate.md` §4-5; ADR-0003, ADR-0008

## Context

There is no single best model: the right model depends on what a run is for.

- **A plumbing check** needs the real endpoints at the lowest price.
- **A comparison** needs the behaviour the films will have.
- **A finished film** needs the best result.

480p is a separate native mode, not a preview of 768p. H3 Max takes segments from 0.92 s; official H3 starts at 5 s.

Verification added three constraints:

- image models must take a seed (ADR-0008);
- a reference image is drawn from text, so it needs a text-to-image model, not an edit model;
- on H3 Max, the first and end frames count toward the 4,096 reference tokens included in the price. At 16:9 768p, two frames and two square references come to 4,064 tokens.

## Decision

- **A profile is chosen by purpose.** Each profile names its models and settings:

  | Profile | For                                | Video model                 | Height | Segments                    | References and keyframes                                                   |
  | ------- | ---------------------------------- | --------------------------- | ------ | --------------------------- | -------------------------------------------------------------------------- |
  | `smoke` | The real endpoints work end to end | H3 Max Turbo image-to-video | 480 px | two of about 1 s, a fixture | FLUX 2 Flash, and FLUX 2 Flash edit                                        |
  | `eval`  | Comparing models on short films    | The model being compared    | 768 px | three of about 4 s          | FLUX 2 Flash, and FLUX 2 Flash edit                                        |
  | `film`  | The finished videos                | H3 Max reference-to-video   | 768 px | written, near 10 s          | FLUX 2 Flash, and an edit model with a seed, chosen on the first keyframes |

- **The smoke run uses a small fixture description, not the writer.** A writer asked for 45 s or more cannot produce two segments of a second.
- **Recommended settings, not constants:**
  - segments near 10 s, which the writer aims for within the model's limits;
  - native audio with a short crossfade until the first film is heard;
  - at most two references per segment on H3 Max, so the price stays within the included tokens.

  The model's price function counts reference tokens either way.

- **The film profile starts with H3 Max reference-to-video.** It is the one model that promises exact first and end frames while taking references. Official H3 image-to-video, the model the assignment names, is compared to it with the `eval` profile.

- **Extend first (amended 2026-11-27).**
  - The profiles that continue by H3 extend are the recommended ones: extend goes on with the same video, and its seams were the only ones a person liked (ADR-0012, amended). They are listed first, and `film-extend` is the default.
  - The others redraw each part from a frame, so their seams show. They are not offered as a choice beside extend for now; they stay in the catalog, listed after it under a quiet heading, so films made with them replay and the evals keep comparing.
  - **The smoke profile is a small real film** the person takes through every step: opened by H3 Max reference-to-video, continued by H3 Max extend, at 480p, in parts of about 3 s, from three parts on and as long as the person asks. The writer drafts it, so the fixture description and the two parts of a second above no longer hold. A part outlasts the 2.1 s of motion the next one is shown, which both extend's source (1.625 s at the least) and reference-to-video's motion clip (2 to 15 s) need.

## Alternatives

- **One default model for everything.** Rejected: smoke runs would cost what films cost.
- **480p for comparisons.** Rejected: a different take with less detail in the keyframes, so results would not carry over.
- **Seedream 5 Flash edit for images.** Rejected after verification: it takes no seed, and its minimum size excludes 1:1 at 768p.

## Consequences

- **The README names the profile behind each finished video.**
- **Short eval segments measure seams and frame fidelity cheaply, but not drift inside a long clip.** That is checked by watching the films.
