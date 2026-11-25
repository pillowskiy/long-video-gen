# ADR-0004. One library package; the apps consume it

- **Status:** accepted, 2026-11-25
- **Sources:** `ARCHITECTURE.md`; `docs/model.md`, "The library and the API"

## Context

We test hypotheses and improve parts of the system in parallel, so the algorithms must be swappable and their heavy imperative work hidden. That work is fal's queue, polling and errors, and ffmpeg's arguments and seams. The first sketch split the library into a core and several adapter packages joined by ports, with a store among the ports. That spread one model over several packages and put the API's storage decisions inside the library.

## Decision

- **One package, `@long-video/studio`, holds the model and its algorithms.** It is built from components with behaviour:
  - the description and its revisions;
  - the chunking strategies;
  - the decider;
  - the **engine**, which generates (fal);
  - the **codec**, which decodes, measures and encodes (ffmpeg);
  - the **composer**, which joins parts into one video;
  - the flow.
- **Two entry points.**
  - `@long-video/studio` is for Node: the engine, the codec, assets and the flow.
  - `@long-video/studio/model` is pure and runs in the browser: types, `decide`, `evolve`, `view`, `quote` and revisions.
- **Dependencies are passed to `createStudio` as a record:** an engine, a codec and **assets**, the storage of files. A missing one fails the build. There is no container, decorator or string token. Engine, codec and assets are interfaces with interchangeable implementations: fal or a fake, ffmpeg, disk or S3.
- **The library keeps no state of its own.** It takes a film's history and gives a stream of new events (ADR-0005); storing and serving them is the API's job.
- **The apps consume the library.**
  - The API stores events, rebuilds films from them, serves HTTP and the event stream, and resumes renders after a restart.
  - The web shows films and quotes revisions with the pure entry point.

## Alternatives

- **A core package plus one package per adapter.** Rejected: one model spread over several packages, for a boundary the package manager does not need to enforce here.
- **A store port inside the library.** Rejected: what to do with the flow of events is the API's decision.
- **The media directory as a plain option of the codec.** Rejected: where files live is storage, so it is a dependency with its own implementations.

## Consequences

- **The engine and the codec live in the same package as the model.** Boundary checks keep the model's pure part from importing them, and the browser entry point from reaching Node.
- **Files are the one storage the library touches,** because the codec and the composer read and write them inside the flow.
