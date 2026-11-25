# ADR-0005. The film's rules are a decider; the flow is the only imperative loop

- **Status:** accepted, 2026-11-25
- **Sources:**
  - Chassaing, [Functional Event Sourcing Decider](https://thinkbeforecoding.com/post/2021/12/17/functional-event-sourcing-decider);
  - [Emmett: Decider](https://event-driven-io.github.io/emmett/api-reference/decider.html);
  - [Equinox: Decider](https://equinox-project.github.io/equinox-js/docs/core-concepts/decider);
  - Bernhardt, [Boundaries](https://www.destroyallsoftware.com/talks/boundaries)

## Context

A render is dozens of paid requests that take seconds to minutes each, and a process can stop at any point. The rules (budget, limits, retries, the quality gate, best-of-k) must be testable without fal or ffmpeg, and the library must leave storage to the API. A first sketch had a home-made `decide` over step rows plus a runner. The established form of the same idea is the decider: pure decisions over events, with I/O at the edge (functional core, imperative shell).

## Decision

- **The film's rules are three pure functions:**
  - `decide(command, state) -> events`: budget, limits, retries, the gate, best-of-k;
  - `evolve(state, event) -> state`: how a fact changes the film; it applies, never decides;
  - `react(state, now) -> work`: what must happen next (dispatch a step, poll a request, find a lost one, make a local step).
- **The flow is the only imperative loop.** It runs the work through the engine, the codec and the composer, turns each result into a command, passes it to `decide`, and yields the events.
- **History in, events out.** A film is rebuilt from its events with `evolve`. A render is an async iterable of new events, and the API stores each one.
- **The flow continues only after the consumer has stored the event it yielded.** An async generator resumes only when the next event is pulled, which makes the stream a write-ahead log: no effect happens before the fact that announces it is stored.
- **A restart is not a separate path.** The API rebuilds the state from history and starts the flow, and `react` picks up where the facts say the film is.
- **A revision during a render:** the API stops the flow, stores the revision and starts it again. Requests already sent stay in the history and are polled by the new flow.

## Alternatives

- **The home-made decide over step rows with a runner.** Rejected for the canonical decider: same idea, a recognisable form, and storage stays out of the library.
- **A workflow engine or a job queue.** Rejected: fal already queues and retries, and the history already holds every fact.
- **An awaited `fal.subscribe` per step.** Rejected: a restart loses every await and orphans paid requests.

## Consequences

- **The API must store each event before pulling the next.** That is the contract the money guarantee rests on (ADR-0006).
- **The decider is tested by its own idiom:** given events, when a command, then events, with no mocks.
