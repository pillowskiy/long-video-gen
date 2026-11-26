# ADR-0002. The description of a film stays pure; models build inputs

- **Status:** accepted, 2026-11-25; amended the same day after review (requests name inputs by key); amended by ADR-0012 on 2026-11-26: the storyboard is an opening frame and segments, each with its own lines
- **Sources:** `docs/model.md`, "The description"; fal schemas of `minimax/h3/image-to-video` and `minimax/h3-max/reference-to-video`

## Context

Consistency needs a bible: who the characters are, where things happen, how the film looks. A first sketch put take numbers inside characters and segments, and left the bible as loose strings that some unnamed helper glued into prompts. Prompts are not portable either. H3 reference-to-video refers to "Image 1" in its prompt; H3 image-to-video takes a plain prompt and two frame fields.

## Decision

- **The bible and the storyboard only describe.**
  - The bible holds the look (style, mood, camera language) and the references (characters and places).
  - The storyboard alternates keyframes and segments: K0 S1 K1 ... SN KN.
  - A keyframe names the references it shows.
- **Takes are the description's selection:** which take of each reference, keyframe and segment is chosen. A reference, keyframe or segment never carries a take number itself.
- **The library builds a structured request per step:** action, camera, look, seconds, and its first frame, last frame and references, named by the keys of the steps that make them. At dispatch the files those steps made are substituted, and the model builds its endpoint's input from the request. A prompt template belongs to the model that needs it.
- **A keyframe's references are only the ones it shows.** Editing a place re-draws only the keyframes in that place and the segments between them.

## Alternatives

- **Prompt strings built in the core.** Rejected: the core would learn every endpoint's prompt conventions.
- **Files in the request and the key.** Rejected: a key could not be computed before its inputs were made, so a new film could not be quoted.
- **Take numbers on each element.** Rejected: a take is a choice among outputs, not a property of a character or a segment.
- **Every reference on every step.** Rejected: one edit of a minor place would re-draw the whole film.

## Consequences

- **A model's version is part of the key,** so a new prompt template re-renders what it touches, deliberately.
- **The writer must say who appears in each keyframe.** That is part of its schema.
