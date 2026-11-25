# ADR-0003. Chunking is a strategy; no transitions between parts

- **Status:** accepted, 2026-11-25
- **Sources:** `docs/investigate.md` §2-4; `docs/model.md`, "From description to steps"

## Context

The film must play as one take: each part continues the previous one, with no transitions. A hosted model can be made to continue a clip in three known ways, and the evidence pulls in two directions:

- **keyframes first** bound drift and keep fixes local, but fix position at a seam, not velocity;
- **native extend** sees the last second or more of motion and sound, but drift compounds and a fix re-renders everything after it;
- **last-frame chaining** is the simplest and the weakest.

Which one gives the better film is an empirical question, and it will keep changing as models change.

## Decision

- **How the film is cut into parts, and what each part is made from, is a chunking strategy chosen by the film's profile:**
  - **anchors:** every keyframe drawn from the references it shows; each segment animated from its first keyframe to its last. Segments do not depend on each other.
  - **chain:** each segment starts from the last frame of the previous one.
  - **extend:** each segment continues the previous clip with the model's native extend.
- **A strategy only shapes the steps and tells the composer how its seams join.** Keys, quotes, the decider and the flow are the same for every strategy.
- **A strategy declares what it needs from a model** (anchors needs first and last frames). A profile is checked against its cards when it is chosen, not when it fails mid-render.
- **Anchors is the starting default.** It keeps identity tied to the references at every seam, renders all segments in parallel, and lets a fix cost one or two clips. The evals may replace it.
- **No transitions.** A seam may drop a duplicated frame, ramp a colour step, or blend a few frames where motion is low. It never fades, wipes or cuts between scenes.

## Alternatives

- **One fixed method.** Rejected: the better one is not known yet, and the model is built so that it can be swapped.
- **Crossfades or cuts between parts.** Rejected: the film would read as a set of clips.

## Consequences

- **Anchors' known weakness is velocity at the seam.** Continuation-phrased prompts, clean poses at keyframes, the seam measures and a few frames of repair address it; they do not remove it.
- **A new method is a new strategy and a profile,** such as a model with middle frames or a retake across a seam. The rest of the library does not change.
