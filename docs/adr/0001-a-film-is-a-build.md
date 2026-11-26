# ADR-0001. A film is a build

- **Status:** accepted, 2026-11-25; amended the same day after review (a revision is a whole new description)
- **Sources:** `docs/model.md`; `docs/investigate.md` §1-3; Mokhov, Mitchell, Peyton Jones, [Build Systems à la Carte](https://www.microsoft.com/en-us/research/uploads/prod/2018/03/build-systems.pdf)

## Context

The assignment asks for three things at once:

- the cost of a generation known before it starts;
- a sensible outcome when one part fails or comes out badly;
- a fix of one part without regenerating everything.

Generation is slow and paid per second. Products regenerate one shot at a time, but none of them quotes a whole film or a fix before it runs.

## Decision

- **The person describes the film: the bible, the storyboard and the selected takes.** Every image, clip and the final video is the output of a step derived from that description.
- **A step's key is the hash of its model and version, its request, its take and the keys of its inputs.** Files enter at dispatch, not the key, so a new film's keys are all known before anything runs. A key that has an output never runs again, and an output is never overwritten.
- **Rendering makes the steps the description needs and does not have yet.**
- **A revision is a new version of the whole description.**
  - Retakes, selecting an earlier take, rewrites, inserts and removals are all edits of it.
  - Which steps it affects follows from the keys that changed.
  - Its price is the price of the steps without outputs, known before it is applied.
- **Selecting an earlier take is free,** because its outputs exist.

## Alternatives

- **A pipeline script run top to bottom.** Rejected: a failure or an edit restarts it, and the price of an edit is unknown until it is paid.
- **A record per part holding its current file and status.** Rejected: a new take replaces the old one, and invalidation becomes a hand-written rule for every edit.
- **A typed algebra of changes (rewrite, insert, remove).** Rejected: the keys already say what changed, and an edit made as text has no natural change type.
- **A workflow engine (Temporal, Inngest).** Rejected: it makes a script durable, but it neither reuses outputs by their inputs nor quotes an edit.

## Consequences

- **Storage grows with every take.** Sweeping outputs no description refers to is later work.
- **A change in how a model builds its input re-keys its steps.** That re-renders on purpose; keys come from canonical JSON so that formatting never does.
- **A revision stores the whole description.** That is kilobytes, which is fine.
