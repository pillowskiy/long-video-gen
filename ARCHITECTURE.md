# Architecture

How we split code: what lives together, what lives apart, and through what the parts see each other. What each module does is visible in the code, so this file holds only the principles. Boundaries a machine can check are checked by `pnpm check:boundaries`.

## General

- **Cohesion by meaning.** What changes for one reason lives together. Code is split by concepts of the film, not by technical file type.
- **Coupling one way, through a narrow surface.** Dependencies point from the complex to the simple, without cycles. A module sees only what its owner chose to export.
- **The narrowest scope of ownership.** Code and state live in the smallest scope that owns them and move up only when there really are more owners. Shared code appears after the second use.
- **A rule lives in one place.** A price, a limit, a seam treatment or a kind of failure has one owner; everything else calls it.
- **Split by responsibility, not by line count.** A module, folder or file has to earn its existence.

## The library and the apps

**One library holds the model and its algorithms; the apps consume it.**

- **The library is built from components with behaviour,** each owning its rules:
  - the description of a film and its revisions;
  - the chunking strategies;
  - the decider;
  - the engine;
  - the codec;
  - the composer;
  - the flow.
- **Its pure part runs in the browser too, and imports nothing that does I/O.**
- **The library keeps no state of its own.** It takes a film's history and gives new events. What happens to them is the app's decision: storing, streaming, resuming.
- **Rules are pure functions over values.** The flow is the only imperative loop: it runs work through the components and turns results into facts.
- **The library depends on abstractions it declares, given by the app that composes it:**
  - what generates;
  - what decodes and encodes;
  - where files live.

  Each has interchangeable implementations. A provider's or a tool's detail stays in its implementation and never shapes the model.

- **One composition root per app** reads the environment and chooses implementations. The library reads none.

**The apps.**

- **The API** stores events, rebuilds films from them, serves HTTP and the event stream, and resumes work after a restart. Its routes identify the call and pass it on.
- **The web** shows films and quotes revisions with the library's pure part.

## Tests

Tests pin the model's rules, the person's scenarios, narrow technical spots and caught regressions, never wiring or coverage. The full model is in `TESTING.md`.
