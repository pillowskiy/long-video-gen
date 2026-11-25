# ADR-0010. Profiles by purpose, not one default model

- **Status:** accepted, 2026-11-25; amended the same day after review and verification (image cards with a seed; anchors-only smoke; the reference-token limit)
- **Sources:** `docs/investigate.md` §4-5; ADR-0003, ADR-0008

## Context

There is no single best model: the right card depends on what a run is for.

- **A plumbing check** needs the real endpoints at the lowest price.
- **A comparison** needs the behaviour the films will have.
- **A finished film** needs the best result.

480p is a separate native mode, not a preview of 768p. H3 Max takes segments from 0.92 s; official H3 starts at 5 s.

Verification added three constraints:

- image cards must take a seed (ADR-0008);
- a reference image is drawn from text, so it needs a text-to-image card, not an edit card;
- on H3 Max, the first and end frames count toward the 4,096 reference tokens included in the price. At 16:9 768p, two frames and two square references come to 4,064 tokens.

## Decision

- **A profile is chosen by purpose.** Each profile names its cards and settings:

  | Profile | For                                | Video card                  | Resolution | Segments                    | References and keyframes                                                  |
  | ------- | ---------------------------------- | --------------------------- | ---------- | --------------------------- | ------------------------------------------------------------------------- |
  | `smoke` | The real endpoints work end to end | H3 Max Turbo image-to-video | 480p       | two of about 1 s, a fixture | FLUX 2 Flash, and FLUX 2 Flash edit                                       |
  | `eval`  | Comparing cards on short films     | The card being compared     | 768p       | three of about 4 s          | FLUX 2 Flash, and FLUX 2 Flash edit                                       |
  | `film`  | The finished videos                | H3 Max reference-to-video   | 768p       | written, near 10 s          | FLUX 2 Flash, and an edit card with a seed, chosen on the first keyframes |

- **The smoke run uses a small fixture description, not the writer.** A writer asked for 45 s or more cannot produce two segments of a second.
- **Recommended settings, not constants:**
  - segments near 10 s, which the writer aims for within the card's limits;
  - native audio with a short crossfade until the first film is heard;
  - at most two references per segment on H3 Max, so the price stays within the included tokens.

  The card's price function counts reference tokens either way.

- **The film profile starts with H3 Max reference-to-video.** It is the one card that promises exact first and end frames while taking references. Official H3 image-to-video, the model the assignment names, is compared to it with the `eval` profile.

## Alternatives

- **One default model for everything.** Rejected: smoke runs would cost what films cost.
- **480p for comparisons.** Rejected: a different take with less detail in the keyframes, so results would not carry over.
- **Seedream 5 Flash edit for images.** Rejected after verification: it takes no seed, and its minimum size excludes 1:1 at 768p.

## Consequences

- **The README names the profile behind each finished video.**
- **Short eval segments measure seams and frame fidelity cheaply, but not drift inside a long clip.** That is checked by watching the films.
