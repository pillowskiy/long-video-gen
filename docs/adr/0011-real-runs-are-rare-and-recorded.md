# ADR-0011. Real runs are rare and recorded

- **Status:** accepted, 2026-11-25
- **Sources:** ADR-0005, ADR-0008, ADR-0010; `TESTING.md`

## Context

The budget is $150 and generation is not deterministic. Running real fal often would spend the budget on watching the same machinery work, and its results would still change from run to run. Everything we write is deterministic, given its inputs: keys, quotes, decisions, the composer and the measures. Only the engine's outputs are not.

## Decision

- **A real run is rare and has a purpose:**
  - a smoke run proves the endpoints;
  - an eval compares hypotheses;
  - a film is a deliverable.
- **Every real run is recorded:**
  - the requests sent;
  - the responses;
  - the files that came back;
  - the events.

  A recorded engine replays them, so the composer, the measures, the decider and the flow are tested on real, non-deterministic outputs as often as we like, for free.

- **Spending follows the order that buys the most certainty first:**
  1. the checks of cents:
     - seed reproducibility;
     - billing of an extend's repeated head;
     - billing of a refusal;
     - access to the request history;
  2. smoke runs;
  3. evals at short segments;
  4. the films.
- **Non-determinism stays in the model,** in the gate, best of k and the retake share. It is never assumed away by the tests.

## Alternatives

- **Real fal in every test run.** Rejected: it spends money on what a recording proves, and its results flake.
- **Only a synthetic fake engine.** Rejected: the composer and the gate would never meet a real clip's colour shifts, eased endings and missed frames.

## Consequences

- **Recordings are committed as fixtures, with the files kept small (short, low resolution).** A model change or a new card needs a new recording.
- **Scenarios of non-determinism beyond what was recorded are not covered,** and the evals and the gate carry that risk.
