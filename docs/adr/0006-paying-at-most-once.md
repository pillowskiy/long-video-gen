# ADR-0006. A request is paid for at most once

- **Status:** accepted, 2026-11-25
- **Sources:**
  - fal [queue](https://fal.ai/docs/documentation/model-apis/inference/queue);
  - fal [requests by endpoint](https://fal.ai/docs/platform-apis/v1/models/requests/by-endpoint);
  - fal [webhooks](https://fal.ai/docs/documentation/model-apis/inference/webhooks);
  - [fal-js#238](https://github.com/fal-ai/fal-js/issues/238);
  - `docs/investigate.md` §4

## Context

The person's money is spent per request, and losing it to a crash or paying twice is not acceptable. fal keeps every queued request and serves its status by `request_id` from any process, but it has no idempotency key. Its JS client retries a submit on its own and can replay the POST after a transport error, creating a duplicate, billed job. Between fal accepting a request and us recording its id, a process can die.

## Decision

- **The intent comes first.**
  - `decide` emits `step-sending` with the attempt and the reserved price, inside the budget.
  - The flow sends nothing until the API has stored that event.
  - Budget checks see every reservation, because one film's events have one writer.
- **One POST per attempt, never replayed by a client.** The engine submits to fal's queue without automatic retry. An accepted request becomes `step-submitted` with its `request_id`.
- **An unknown outcome is found, never resent.** A `step-sending` without a `request_id` is either a crash or a lost response. For it, `react` asks the engine to find the request.
  - The engine searches fal's request history (`/v1/models/requests/by-endpoint`) by endpoint, time window and input. Requests are deterministic, so the seed derived from the key identifies the input.
  - When the request is found, the flow adopts it.
  - When it is absent after the window, the attempt counts as never sent and may be sent again.
  - Until then the reservation holds, and only the steps that depend on it wait.
- **An output is a fact only once it is stored.** `step-made` comes after assets hold the file; storing by content makes a repeated store harmless.
- **Webhooks are an accelerator where a public address exists,** with the step key in their URL. The guarantee never depends on them.

## Alternatives

- **Accept the crash window.** Rejected: it loses the person's money, bounded or not.
- **Resend on any doubt.** Rejected: it pays twice.
- **Webhooks as the guarantee.** Rejected: a local prototype has no public address, and delivery stops when fal's stored result expires.

## Consequences

- **The key must have access to fal's platform API.** If it does not, an unknown outcome waits for the person instead of resending.
- **Finding a request costs a delay:** fal lists only finished requests, so an unknown attempt resolves after its request would have finished.
- **A duplicate created by fal itself would still be billed,** but it is detected and shown.
