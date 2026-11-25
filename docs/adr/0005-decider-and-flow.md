# ADR-0005. Decisions and scheduling are pure; the flow is the only imperative loop

- **Status:** accepted, 2026-11-25; amended the same day after review and verification (`next` replaces `react` and self-sent commands; the write-ahead discipline is stated)
- **Sources:**
  - Chassaing, [Functional Event Sourcing Decider](https://thinkbeforecoding.com/post/2021/12/17/functional-event-sourcing-decider), and his Process type (`resume`, `react`);
  - [Emmett: Decider](https://event-driven-io.github.io/emmett/api-reference/decider.html);
  - Bernhardt, [Boundaries](https://www.destroyallsoftware.com/talks/boundaries) and the screencast "Functional Core, Imperative Shell"

## Context

A render is dozens of paid requests that take seconds to minutes each, and a process can stop at any point. The rules (budget, limits, retries) must be testable without fal or ffmpeg, and the library leaves storage to the API.

A first sketch used the decider's names loosely. Its `react` sent `dispatch` commands to itself, and engine reports passed through `decide` only to be mapped one to one. The scheduling rules were split between two functions.

## Decision

- **The film's logic is pure functions over events:**
  - **`decide(command, state) -> events`,** with `initialState`, for what the person asks: draft, revise, render, stop. This is the decider, as Chassaing and Emmett define it.
  - **`next(state, now) -> { events, work }`** holds every scheduling rule in one place: which ready steps to reserve and send within concurrency and budget, when a transient failure is retried, when a render halts. In Chassaing's terms it is a process manager's `resume`.
  - **`evolve(state, event) -> state`** applies a fact and decides nothing.
- **What the engine and the codec report is recorded as facts directly** (submitted, made, failed). An observation is not a decision.
- **The flow is the only imperative loop.** It runs `next`, yields its events, performs its work, yields what comes back, and evolves.
- **History in, events out.** A film is rebuilt from its events. A render is an async iterable of new events, and the API stores each one.
- **Write-ahead, with its discipline stated.** A script confirmed that the generator holds this only under the rules below.
  - Paid effects start only in the generator's body, right after the yield of the event that announces them.
  - Promises in flight only return results, which come back through the body.
  - The consumer stores each event before pulling the next one, with no read-ahead and no concurrent `next()`. A buffering stream adapter, an unawaited store or a second reader each break it.
  - A test with a slow consumer pins the rule: no request is sent while its event is unstored.
- **A restart is not a separate path.** The API rebuilds the state and starts the flow. A sending left by a previous flow, without a request id, is unknown (ADR-0006); a sending of the current flow is a POST still in flight.
- **A revision during a render:** the API stops the flow, stores the revision and starts it again. Submitted requests stay in history and are polled by the new flow.

## Alternatives

- **`react` producing commands back into `decide`.** Rejected after review: commands the system sends itself, and a rule split across two functions.
- **A workflow engine or a job queue.** Rejected: fal already queues and retries, and the history holds every fact.
- **An awaited `fal.subscribe` per step.** Rejected: a restart loses every await and orphans paid requests.
- **An explicit `append` callback instead of a generator.** Considered. The generator is kept for its consumer API, with the discipline above and a test pinning it.

## Consequences

- **The consumer contract is the money guarantee's foundation.** The API's render loop is the only consumer, and it is tested with a slow store.
- **Decisions are tested in their own idiom:** given events, when a command, then events, with no mocks.
