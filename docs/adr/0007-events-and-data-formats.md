# ADR-0007. Events are facts; the API serves views

- **Status:** accepted, 2026-11-25; amended the same day after review (views and quotes computed by the API; no upcasters until needed)
- **Sources:**
  - Young, [Versioning in an Event Sourced System](https://leanpub.com/esversioning/read);
  - [Emmett: Event](https://event-driven-io.github.io/emmett/api-reference/event.html);
  - Fowler, [What do you mean by "Event-Driven"?](https://www.martinfowler.com/articles/201701-event-driven.html), for the background

## Context

The library yields events. The API stores them and shows the film to one person in a browser while it renders. Every shape that crosses a boundary needs one owner:

- the event;
- the stored record;
- what the browser receives;
- what it sends.

A first design ran the model in the browser too: a fold over events, gap detection and upcasters. Review found that too heavy for one local user.

## Decision

- **A library event is `{ type, data }`: a fact, with everything `evolve` needs and no lookups.**
  - It records outcomes, not requests.
  - A revision carries the whole new description and the quote the person saw.
  - Replay after a code change gives the same film.
- **Values are JSON-safe and exact:**
  - money in integer micro-dollars;
  - time in ISO-8601 UTC;
  - durations in integer milliseconds or frames;
  - files as asset hashes, never URLs, since a URL belongs to delivery.
- **The API wraps each event in its envelope** (stream, version, id, recorded time). The library knows no stream positions.
- **The API computes `view(state)` and the quotes of revisions.** It sends the view to the browser and pushes each change over SSE, so the person watches a render as it happens. The browser only shows.
- **Commands carry `expectedVersion`.** A revision quoted on an older version gets a fresh quote instead of being applied.
- **Stored events are never rewritten.**
  - A new version of an event must be convertible from the old one and is upcast when read.
  - A change that is not convertible is a new event type, and old events of the previous type stay in history.
  - No upcaster is written until a stored format actually changes.

## Alternatives

- **Snapshots of the whole film in every event.** Rejected: duplicated state that grows with the film.
- **Commands stored as events.** Rejected: replay would re-run business logic, which drifts as the code changes.
- **Floating-point dollars.** Rejected: `0.1 * 3` is `0.30000000000000004`, and a sum of dozens of steps would not match its quote.
- **The model folding events in the browser.** Rejected after review: machinery for one local user that the API can replace with views.

## Consequences

- **The event types are the library's public contract,** versioned by the rules above.
- **Every change of a film costs the browser one view.** Kilobytes, for one person.
