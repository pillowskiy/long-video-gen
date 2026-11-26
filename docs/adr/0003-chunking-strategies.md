# ADR-0003. Chunking is a strategy; anchors first; no transitions

- **Status:** accepted, 2026-11-25; amended the same day after review (anchors only in the first version); superseded in part by ADR-0012 on 2026-11-26: parts continue each other, and neither anchors nor native extend is used
- **Sources:** `docs/investigate.md` §2-4; `docs/model.md`, "From description to steps"

## Context

The film must play as one take: each part continues the previous one, with no transitions. A hosted model can be made to continue a clip in three known ways, and the evidence pulls in two directions.

- **Keyframes first** bound drift and keep fixes local, but fix position at a seam, not velocity.
- **Native extend** sees the last second of motion and sound, but drift compounds and a fix re-renders everything after it.
- **Last-frame chaining** is the simplest and the weakest.

Each extra strategy also needs its own seam rule in the composer, and extend needs a repeated head of 1.625 s aligned away. Five days do not buy all three.

## Decision

- **How the storyboard becomes steps, and what each segment is made from, is a strategy chosen by the film's profile.** It plugs into `compile`, and the composer's seam rule follows it. Keys, quotes, scheduling and the flow are the same for every strategy.
- **The first version ships anchors only.**
  - Every keyframe is drawn from the references it shows.
  - Each segment is animated from its first keyframe to its last.
  - Segments do not depend on each other, render in parallel, and a fix costs one or two clips.
- **Chain and extend come later,** as strategies in `compile`.
- **A strategy declares what it needs from a model** (anchors needs first and last frames). A profile is checked against its models when it is chosen.
- **No transitions.** A seam drops the duplicated frame, ramps a colour step, or blends a few frames where motion is low; it never fades, wipes or cuts between scenes.
- **A segment's length belongs to the description.** The writer chooses it within the model's limits, near the profile's recommended length.

## Alternatives

- **All three strategies now.** Rejected for the deadline: each needs its own seam handling, and the comparison needs evals the budget cannot make statistically strong.
- **Crossfades or cuts between parts.** Rejected: the film would read as a set of clips.

## Consequences

- **Anchors' known weakness is velocity at the seam.** Prompts phrased as continuation, clean poses at keyframes and the seam measures address it; they do not remove it.
- **Chain and extend stay hypotheses with a place to land.**
