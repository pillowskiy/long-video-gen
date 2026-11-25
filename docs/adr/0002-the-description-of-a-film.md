# ADR-0002. The description of a film stays pure; model cards render requests

- **Status:** accepted, 2026-11-25
- **Sources:** `docs/model.md`, "The description"; fal schemas of `minimax/h3/image-to-video` and `minimax/h3-max/reference-to-video`

## Context

Consistency needs a bible: who the characters are, where things happen, how the film looks. The first sketch put take numbers inside characters and segments, and left the bible as loose strings that some unnamed helper had to glue into prompts. Prompts are not portable either. H3 reference-to-video refers to "Image 1" in the prompt; H3 image-to-video takes a plain prompt and two frame fields.

## Decision

- **The bible and the storyboard only describe.**
  - The bible holds the look (style, mood, camera language) and the references (characters and places, each with a description).
  - The storyboard alternates keyframes and segments: K0 S1 K1 ... SN KN.
  - A keyframe names the references it shows.
- **Takes are kept apart, as the film's selection:** which take of each part is chosen. A description never carries a take number.
- **The library builds a structured request per step** (action, camera, look, seconds, first and last frame, references by name). A model card renders it into its endpoint's prompt and fields. A prompt template belongs to the card that needs it.
- **A keyframe's references are only the ones it shows.** Editing a place re-draws only the keyframes in that place and the segments between them.

## Alternatives

- **Prompt strings built in the core.** Rejected: the core would learn every endpoint's prompt conventions, and a template change would hide inside the domain.
- **Take numbers on each description.** Rejected: a take is a choice among outputs, not a property of a character or a segment.
- **Every reference on every step.** Rejected: one edit of a minor place would re-draw the whole film.

## Consequences

- **A card's version is part of the key,** so a new prompt template re-renders what it touches, deliberately.
- **The writer has to say who appears in each keyframe.** That becomes part of its output schema.
