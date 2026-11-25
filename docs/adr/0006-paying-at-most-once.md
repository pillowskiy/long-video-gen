# ADR-0006. A request is paid for at most once

- **Status:** accepted, 2026-11-25; amended the same day after review and verification (an unknown outcome is held, not searched; submit outcomes classified)
- **Sources:**
  - fal [queue](https://fal.ai/docs/documentation/model-apis/inference/queue), [reliability](https://fal.ai/docs/documentation/model-apis/inference/reliability), [errors](https://fal.ai/docs/documentation/model-apis/errors), [FAQ](https://fal.ai/docs/documentation/model-apis/faq);
  - [fal-js#238](https://github.com/fal-ai/fal-js/issues/238);
  - a stubbed-fetch run of `@fal-ai/client` 1.11.0;
  - `docs/investigate.md` §4

## Context

The person's money is spent per request; losing it to a crash or paying twice is not acceptable. fal keeps every queued request and serves its status by `request_id` from any process, but it has no idempotency key. Its JS client retries a submit on its own. On 1.11.0 a timeout, a reset connection or a 504 sends the POST twice, the second time to a backup domain. Whether that creates a billed duplicate is unverified.

A first design searched fal's request history for a request whose outcome was unknown. Verification showed it unsound: whether running requests are listed is undocumented, the queue has no size limit, and "absent after a window" could pay twice. It also needed payload storage and a key with history access.

## Decision

- **The reservation comes first.** `next` emits `step-sending` with the attempt and the reserved price, inside the budget, and the flow sends nothing until it is stored. Budget checks see every reservation, because one film's events have one writer.
- **One POST per attempt, as a plain request to fal's queue, without the client's automatic retry.** The request sets `x-app-fal-disable-fallback`, so a request is never rerouted to another model.
- **Submit outcomes are classified, and only definite ones act:**

  | Outcome of the POST                                                                 | Becomes                                                   |
  | ----------------------------------------------------------------------------------- | --------------------------------------------------------- |
  | 2xx with a `request_id`                                                             | `step-submitted`, polled by that id, also after a restart |
  | 400, 401, 403, 404, 413, 422                                                        | `step-failed: refused`; the request was not accepted      |
  | A timeout, a reset connection, any other status, or a crash before the id is stored | unknown                                                   |

- **An unknown outcome is held, never resent automatically.** The reservation stays, only the steps that depend on it wait, and the person sees it and decides.
- **Failures after acceptance are different.** A 5xx during execution is not billed and is retried as a new attempt. Reading a status or a result is retried freely, since reads cost nothing.
- **Cost is recorded wherever it may occur.** `step-made` carries the cost. A refusal carries its reservation as cost, since fal "may still charge" a 422 that used GPU time, until billing events say otherwise.
- **An output is a fact only once it is stored in assets.** Storing by content makes a repeat harmless.

## Alternatives

- **Searching fal's request history for an unknown outcome.** Rejected after verification: unsound as described above. It stays in ADR-0009 as a later improvement.
- **Resend on any doubt.** Rejected: it pays twice.
- **Webhooks as the guarantee.** Rejected: a local prototype has no public address.

## Consequences

- **A crash in the moment between fal accepting a request and its id being stored leaves one part waiting for the person.** That moment is milliseconds in one local process; the money is never spent twice.
- **No fal platform API access is needed for the guarantee.**
