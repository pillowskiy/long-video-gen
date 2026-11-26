# ADR-0013. The composer measures every seam and can show it

- **Status:** accepted, 2026-11-26; extends ADR-0008's measures
- **Sources:** `docs/investigate.md` §8; `docs/evidence/seams/`

## Context

ADR-0008 decided that measures flag a clip and a person decides on a retake. The seam study showed which measures a seam needs, and that a person cannot judge a seam from numbers alone, or from the eye alone. The person asked for the numbers in the film itself, and as data the API and the web can use.

## Decision

- **When it joins a film, the composer measures every frame:**
  - the camera's velocity;
  - the subject's speed against the camera;
  - what motion cannot explain;
  - the change of the picture, its detail;
  - the sound's level.
- **From those it judges every seam and every part.**
  - A seam is judged by the step of the half-second mean speed, a snap, a one-frame pop, a dip of the sound and a step of detail.
  - A part is judged by its skipped frames and how much its camera's speed swings.
- **Each judgement is against what the same film does inside its parts,** floored where a still shot makes tiny changes look large. The thresholds are calibrated once against a person's labels of real seams.
- **The verdicts are part of the film's output.** The measures per frame are a content-addressed file next to it. The API serves both, and the web marks seams and parts by them.
- **A debug film is an optional second output:** the film with a panel of the measures under it and each seam framed by its verdict. A person sees where the numbers come from.
- **Measures flag; they never retake or block.** ADR-0008 stands.

## Alternatives

- **Measures only in a script outside the library.** Rejected: the API and the web could not show them, and they would drift from the composer that makes the seams.
- **Fixed thresholds.** Rejected: a still shot and a running camera differ by two orders of magnitude.
- **A VLM judge.** Still deferred, as in ADR-0008.

## Consequences

- **Composing takes a few seconds more per minute of film,** for the motion measures.
- **The first verdicts are only as good as the calibration,** which needs a person to label real seams once.
