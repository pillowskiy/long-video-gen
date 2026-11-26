# ADR-0004. One library package; the apps consume it

- **Status:** accepted, 2026-11-25; amended the same day after review (one entry point; the browser does not run the model)
- **Sources:** `ARCHITECTURE.md`; `docs/model.md`, "The library and the API"

## Context

We test hypotheses and improve parts of the system in parallel, so the algorithms must be swappable and their heavy imperative work hidden: fal's queue and errors, ffmpeg's arguments and seams. A first sketch spread one model over a core and several adapter packages joined by ports, with a store among them.

## Decision

- **One package, `@long-video/studio`, holds the model and its algorithms.** It is built from components with behaviour:
  - the description and its revisions;
  - the strategies;
  - the decisions and the scheduler;
  - the **engine**, which generates (fal);
  - the **codec**, which decodes, measures and encodes (ffmpeg);
  - the **composer**, which joins parts into one video;
  - the flow.
- **Dependencies are passed to `new Studio({ ... })` as a record, with run options over exported defaults:**
  - an engine;
  - a codec;
  - **assets**, the storage of files.

  A missing one fails the build. There is no container, decorator or string token. Each is an interface with interchangeable implementations: fal or a fake, ffmpeg, disk or S3.

- **The library keeps no state of its own.** It takes a film's history and gives new events (ADR-0005); storing and serving them is the API's job.
- **The apps consume the library.**
  - The API stores events, rebuilds films, computes views and quotes, streams updates and resumes renders after a restart.
  - The web shows what the API serves; it does not run the model.
- **One entry point.**

## Alternatives

- **A core package plus one package per adapter.** Rejected: one model spread over several packages, for a boundary the package manager does not need to enforce here.
- **A store port inside the library.** Rejected: what to do with the events is the API's decision.
- **The media directory as a plain option of the codec.** Rejected: where files live is storage, so it is a dependency with its own implementations.
- **A second, pure entry point so the browser can fold events and quote revisions.** Rejected after review: it ships key hashing and prices to the browser for one local user, and the API can compute both.

## Consequences

- **Files are the one storage the library touches,** because the codec and the composer read and write them inside the flow.
- **A revision's quote is a request to the API.**
