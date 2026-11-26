# ADR-0009. What the first version leaves out, and where it would plug in

- **Status:** accepted, 2026-11-25; amended the same day after review (the deferrals of review added); amended by ADR-0012 on 2026-11-26: continuing from the last frame is in, native extend is rejected
- **Sources:** ADR-0003 to ADR-0008; `docs/model.md`

## Context

The first version has to prove the root model and deliver what the assignment grades within five days:

- a film as a build;
- anchors;
- pure decisions with a write-ahead flow;
- money spent at most once;
- the composer;
- the films.

Several well-known pieces of mature systems are tempting around it, and each would add code, infrastructure or cost before the model has shown it works. Each one is left out on purpose. The model already has the place where it would go, so adding it later is an extension, not a rewrite. This table is also the start of the README's "before production".

## Decision

| Left out                                       | Why the first version does without it                                           | Where it plugs in later                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Workflow engine (Temporal, Inngest, Restate)   | The history of events and the flow already resume a render after any stop       | Nowhere in the library; an app could run a flow inside one if it ever needed to       |
| Job queue                                      | fal queues and retries requests itself; one flow runs per film                  | The API, to hand flows to workers when there is more than one process                 |
| DI container                                   | Three dependencies are a record passed to `new Studio`, checked by the compiler | Nothing to plug: a new dependency is a new field of the record                        |
| Several API instances, leases on films         | One process serves the prototype; one film's events have one writer             | The API takes a lease on a film before running its flow                               |
| Auth, accounts, hosting beyond a local compose | A local demo for one person                                                     | The API and its deployment                                                            |
| Webhooks                                       | A local demo has no public address; the guarantee never depends on them         | The engine, as a faster path to the same facts                                        |
| Searching fal for an unknown request           | Unsound as first designed; the unknown is held for the person instead           | The engine, with an explicit start timeout, a time window and the attempt in the seed |
| Automatic retakes, best of k, calibrated gates | Thresholds need real labelled clips; false alarms spend money                   | `next`, as profile settings over the measures                                         |
| Chain and extend strategies                    | Each needs its own seam rule; anchors first                                     | `compile` and the composer's seam rule                                                |
| An agentic planner                             | One structured call drafts the description, and the person edits it             | The writer step: a planner yields the same description                                |
| An LLM or VLM judge; identity embeddings       | Pixel measures cover seams; judges cost per clip and need calibration           | A new source of measures after `step-made`                                            |
| The model in the browser; upcasters            | The API serves views and quotes; no stored format has changed yet               | A second entry point; `readEvent` when a format changes                               |
| Sweeping outputs nothing refers to             | Storage at prototype scale is small                                             | A job over assets that keeps every hash some history still refers to                  |

## Alternatives

- **Build the mature pieces now, to look production-ready.** Rejected: each costs time and money before the root model has proven itself, and hides the model behind infrastructure.
- **Leave them unnamed.** Rejected: a reviewer would not see that their absence is a choice, nor where they would go.

## Consequences

- **The prototype runs as one process for one person,** which is what the assignment demos.
