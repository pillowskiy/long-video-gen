# ADR-0011. Real runs are rare, recorded, and checked against the bill

- **Status:** accepted, 2026-11-25; amended the same day after review (real clips become fixtures; the full recorded engine dropped)
- **Sources:** ADR-0005, ADR-0008, ADR-0010; `TESTING.md`

## Context

The budget is $150 and generation is not deterministic. Running real fal often would spend money watching the same machinery work, and its results would still change from run to run. Everything we write is deterministic given its inputs: keys, quotes, decisions, scheduling, the composer and the measures. Only the engine's outputs are not, and only the composer and the measures read them.

## Decision

- **A real run is rare and has a purpose:**
  - a check of cents answers one question;
  - a smoke run proves the endpoints;
  - an eval compares cards;
  - a film is a deliverable.
- **Every real run keeps its clips and images.** A few of them, short and small, become fixtures. The composer and the measures are tested on real outputs with eased endings, colour shifts and missed frames as often as we like, for free.
- **Every real run reports what was quoted against what fal billed.** That gives the README its cost of a minute.
- **Spending follows the order that buys the most certainty first:**
  1. the checks of cents:
     - the writer on 5 ideas;
     - seed reproducibility;
     - billing of a refusal;
     - access to billing events;
  2. smoke runs;
  3. evals on short films;
  4. the films.
- **A person scores every delivered film on a five-point rubric:**
  - identity;
  - style;
  - seams;
  - story;
  - audio.

## Alternatives

- **Real fal in every test run.** Rejected: it spends money on what a fixture proves, and its results flake.
- **Recording and replaying whole runs through a recorded engine.** Rejected after review: decisions and scheduling never read pixels, so fixtures for the composer and the measures cover what a replay would.
- **Only a synthetic fake engine.** Rejected: the composer would never meet a real clip.

## Consequences

- **Fixtures are committed and kept small.** A new card or model needs new ones.
- **Non-determinism beyond what was recorded is not covered by tests.** The flags, the person and the evals carry that risk.
