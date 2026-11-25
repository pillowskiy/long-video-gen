# ADR-0001. A film is a build

- **Status:** accepted, 2026-11-25
- **Sources:** `docs/model.md`; `docs/investigate.md` §1-3; Mokhov, Mitchell, Peyton Jones, [Build Systems à la Carte](https://www.microsoft.com/en-us/research/uploads/prod/2018/03/build-systems.pdf)

## Context

The assignment asks for three things at once:

- the cost of a generation, known before it starts;
- a sensible outcome when one part fails or comes out badly;
- a fix of one part without regenerating everything.

Generation is slow and paid per second, and products regenerate one shot at a time. None of them quotes a whole film or a fix before it runs.

## Decision

- **The person describes the film:** the bible, the storyboard and which take of each part is selected. Every image, clip and the final video is the output of a step derived from that description.
- **A step's key is the hash of its model card, its structured request, its take and the keys of its inputs.** A key that has an output is never run again, and an output is never overwritten.
- **Rendering makes the steps the description needs and does not have yet.** Changing the description changes exactly the keys it touches, so invalidation is a consequence of keys, not a rule per kind of edit.
- **A change is a revision: its price and the parts it affects are known before it is applied.** A render, a retake and an edit are priced by the same quote: the price of the steps without outputs.
- **A retake is the next take of a part.** Selecting an earlier take is free, because its outputs exist.

## Alternatives

- **A pipeline script run top to bottom.** Rejected: a failure or an edit restarts it, and the price of an edit is unknown until it is paid.
- **Part rows with a mutable status and a current file.** Rejected: overwriting loses earlier takes, and invalidation becomes a hand-written rule for every edit and strategy.
- **A workflow engine (Temporal, Inngest).** Rejected: it makes a script durable, but it neither reuses outputs by their inputs nor quotes an edit.

## Consequences

- **Storage grows with every take.** Sweeping outputs that no description refers to is later work.
- **A change in how a card builds its request re-keys its steps.** That re-renders on purpose; keys come from canonical JSON so that formatting never does.
