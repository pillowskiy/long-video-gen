# ADR-0008. Stable results: deterministic requests, best of k, empirical gates

- **Status:** accepted, 2026-11-25
- **Sources:** `docs/investigate.md` §2-3 (pass rates, best-of-k in ViMax and AniMaker, VLM limits); fal schemas (`seed`, `prompt_expansion_mode`)

## Context

A generated clip is a sample. The same request can come back good or bad, and about one part in three needs another take. A person cannot be promised a perfect clip, but can be given a result whose quality and cost are predictable. Quality thresholds cannot be derived from documentation; they come from measuring real runs, and they will shift with every hypothesis.

## Decision

- **Requests are deterministic.**
  - The seed is derived from the step's key.
  - Prompt expansion is off.
  - A card pins its endpoint and resolution.

  The same key sends the same request, which makes a film reproducible, a lost request recognisable at fal, and evals comparable on equal seeds.

- **Stability is a profile setting, best of k.** Each part is generated k times and the best-scoring take is selected. With a pass rate p measured by the evals, the chance of a good part is `1 - (1 - p)^k`, and the quote shows the price of that choice before the render.
- **A made clip is measured and judged by a gate:**
  - fidelity to its first and last frame;
  - the seam step against the clip's own frame-to-frame baseline;
  - freezes;
  - length.

  A doubtful clip is retaken within the profile's limit and the budget. The person sees which parts were doubted and why, and has the last word.

- **Thresholds, k and the retake share are empirical parameters of the profile,** calibrated by evals and expected to change with each hypothesis.

## Alternatives

- **Rely on retakes by hand.** Rejected: the person would watch failures a free measure could catch, and the cost would not be predictable.
- **A VLM judge now.** Deferred: it costs per clip, and its strength (identity, narrative) is not where seams fail. It is a later level of the same gate.

## Consequences

- **Whether H3 reproduces a clip from the same seed is not verified yet.** It is checked with two identical short requests before the evals; if it does not, reproducibility weakens, but finding lost requests still works through the stored input.
- **Best of k multiplies the cost of a part by k.** It is the person's choice, priced upfront.
