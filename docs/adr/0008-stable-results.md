# ADR-0008. Stable results: deterministic requests, measures as flags

- **Status:** accepted, 2026-11-25; amended the same day after review and verification (automatic retakes and best of k deferred; models must take a seed); extended by ADR-0013 on 2026-11-26: the composer measures every seam
- **Sources:** `docs/investigate.md` §2-4; fal schemas (`seed`, `prompt_expansion_mode`, `enable_prompt_expansion`)

## Context

A generated clip is a sample. The same request can come back good or bad, and about one part in three needs another take. A person cannot be promised a perfect clip, but can be given a predictable process.

Review found the first design's automatic gate premature:

- thresholds calibrated by evals that five days and $150 cannot make strong;
- automatic retakes that spend money on false alarms;
- best of k that stays at k = 1.

Pixel measures do not see what most often makes a clip bad: the wrong action, a face that morphs.

## Decision

- **Requests are deterministic.**
  - The seed is derived from the key.
  - Prompt expansion is off (`prompt_expansion_mode: disabled`, and `enable_prompt_expansion: false` on extend).
  - Fallback routing is off.
  - A model pins its endpoint and resolution.
  - A model used by a profile must take a seed.

  The same key sends the same request: a film is reproducible, and profiles compare on equal seeds.

- **A made clip is measured by the codec, and the measures are shown on its part as flags:**
  - its first and last frame against its keyframes;
  - the seam step against the clip's own frame-to-frame baseline;
  - freezes;
  - length.
- **Retries are automatic only for transient failures.** A retake is the person's decision, made with the flags in front of them.
- **The quote states its retake allowance as an assumption,** about one retake in three parts, until real runs measure it.
- **Automatic retakes, best of k and calibrated thresholds wait in ADR-0009.** They become profile settings once real clips have been measured and labelled.

## Alternatives

- **An automatic gate with retakes now.** Rejected after review: uncalibrated thresholds would spend the person's money on false alarms.
- **A VLM judge now.** Deferred: it costs per clip and is weak on fine motion.

## Consequences

- **Whether H3 reproduces a clip from the same seed is not verified yet.** It is checked with two identical short requests.
- **Seedream 5 Flash edit has no seed field, so it is not used.** Image models are chosen among those that take one (ADR-0010).
