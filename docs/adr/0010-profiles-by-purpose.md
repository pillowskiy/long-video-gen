# ADR-0010. Profiles by purpose, not one default model

- **Status:** accepted, 2026-11-25
- **Sources:** `docs/investigate.md` §4-5 (prices, durations, 480p behaviour); ADR-0003, ADR-0008

## Context

There is no single best model: the right card depends on what a run is for.

- **A plumbing check** needs the real endpoints at the lowest price.
- **A hypothesis comparison** needs the behaviour the films will have.
- **A finished film** needs the best result.

Segment length and audio are the same kind of choice. 480p is a separate native mode rather than a preview of 768p. H3 Max takes segments from 0.92 s, while official H3 starts at 5 s.

## Decision

- **A profile is chosen by purpose.** Each profile names its strategy, cards, resolution, segment length, audio and policy:

  | Profile | For                                | Video card                    | Resolution | Segments                   | Images                |
  | ------- | ---------------------------------- | ----------------------------- | ---------- | -------------------------- | --------------------- |
  | `smoke` | The real endpoints work end to end | H3 Max Turbo image-to-video   | 480p       | about 1 s, two of them     | FLUX 2 Flash edit     |
  | `eval`  | Comparing hypotheses               | The card the hypothesis names | 768p       | short and few, about 3-5 s | Seedream 5 Flash edit |
  | `film`  | The finished videos                | H3 Max reference-to-video     | 768p       | 10 s                       | Seedream 5 Flash edit |

- **Recommended defaults are settings, not constants:**
  - 10 s segments;
  - native audio with a short crossfade at seams;
  - k = 1;
  - the gate's starting thresholds.

  An eval result replaces a default by changing the profile, never the code.

- **The film profile starts with H3 Max reference-to-video.** It is the one card that promises exact first and end frames while taking references. Official H3 image-to-video, the model the assignment names, is kept as a profile of its own and compared in the evals.

## Alternatives

- **One default model for everything.** Rejected: smoke runs would cost what films cost, and films would get what smoke runs need.
- **480p for evals.** Rejected: it is a different take with less detail in the keyframes, so its results would not carry over to 768p films.

## Consequences

- **The README names the profile behind each finished video.**
- **Shorter eval segments measure seams and fidelity cheaply,** but not drift inside a long clip. That is checked on the films themselves.
