# ADR-0009. What the first version leaves out, and where it would plug in

- **Status:** accepted, 2026-11-25
- **Sources:** ADR-0004, ADR-0005, ADR-0006, ADR-0008; `docs/model.md`

## Context

The first version has to prove the root model: a film as a build, chunking strategies, a decider with a write-ahead flow, and money spent at most once. Several well-known pieces of mature systems are tempting around it, and each would add code, infrastructure or cost before the model has shown it works. Each one is left out on purpose. The model already has the place where it would go, so adding it later is an extension, not a rewrite.

## Decision

| Left out                                        | Why the first version does without it                                                    | Where it plugs in later                                                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Workflow engine (Temporal, Inngest, Restate)    | The history of events and the flow already resume a render after any stop                | Nowhere in the library; an app could run a flow inside an engine's activity if it ever needed one        |
| Job queue                                       | fal queues and retries requests itself; one flow runs per film                           | The API, to hand flows to workers when there is more than one process                                    |
| DI container                                    | Three dependencies are a record passed to `createStudio`, checked by the compiler        | Nothing to plug: a new dependency is a new field of the record                                           |
| Several API instances, leases on films          | One process serves the prototype; one film's events have one writer by expected version  | The API takes a lease on a film before running its flow                                                  |
| Auth and accounts                               | A local demo for one person                                                              | The API, in front of its routes; a film's owner is the API's metadata, not the library's                 |
| Hosting beyond a local compose                  | The assignment asks for something easy to demo                                           | The API's image and its deployment                                                                       |
| Webhooks                                        | A local demo has no public address; the money guarantee never depends on them            | The engine, as a faster path to the same `accepted` and `produced` commands                              |
| An agentic planner (several LLM calls per film) | One structured call drafts the description, and the person edits it before paying        | The writer step: a planner yields the same bible and storyboard                                          |
| An LLM or VLM judge of plans and clips          | Free pixel measures catch where seams fail; a judge costs per clip and is weak on motion | A new dependency that adds measures after `step-made`; `decide` reads them with the profile's thresholds |
| Identity embeddings (faces, DINO, CLIP)         | They need model files and their own calibration                                          | The same place as a judge: another source of measures                                                    |
| Sweeping outputs nothing refers to              | Storage at prototype scale is small                                                      | A job over assets that keeps every hash some film's history still refers to                              |

## Alternatives

- **Build the mature pieces now, to look production-ready.** Rejected: each costs time and money before the root model has proven itself, and each hides the model behind infrastructure.
- **Leave them unnamed.** Rejected: a reviewer would not see that their absence is a choice, nor where they would go.

## Consequences

- **The prototype runs as one process with one person,** which is exactly what the assignment demos.
- **The README's "before production" section starts from this table.**
