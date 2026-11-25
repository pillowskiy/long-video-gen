# ADR-0007. Events are resolved deltas; views are snapshots

- **Status:** accepted, 2026-11-25
- **Sources:**
  - Fowler, [What do you mean by "Event-Driven"?](https://www.martinfowler.com/articles/201701-event-driven.html);
  - [Emmett: Event](https://event-driven-io.github.io/emmett/api-reference/event.html);
  - Young, [Versioning in an Event Sourced System](https://leanpub.com/esversioning/read);
  - Dudycz, [Simple patterns for events schema versioning](https://event-driven.io/en/simple_events_versioning_patterns/)

## Context

The library yields events. The API stores them and sends them to the browser, and the browser shows the film and quotes revisions. Every shape that crosses a boundary needs one owner and one meaning:

- the event the library yields;
- the record the API stores;
- what the browser receives;
- what it sends back.

Stored events live forever, so their format must survive changes of the code.

## Decision

- **A library event is `{ type, data }`: a delta that says what happened.** It carries everything `evolve` needs without a lookup, and no full snapshot of the film.
- **An event holds the resolved outcome, never the request that led to it.**
  - An insert carries the new segment's id and position.
  - A revision carries the changes as applied and the quote the person saw.
  - Replaying old events after the code changed still gives the same film.
- **The API wraps each event in its own envelope** (stream, version, id, recorded time). The library knows no stream positions.
- **A view is a snapshot computed by `view(state)`, never stored as an event.** The browser receives the view at version N, then the events after it over SSE, with the version as the event id. It applies them with the same `evolve`. After a disconnect, `Last-Event-ID` resumes; a gap in versions fetches a new snapshot.
- **Commands carry `expectedVersion`.** A revision quoted on an older version is answered with a fresh quote instead of being applied.
- **Values are JSON-safe and exact:**
  - money is integer micro-dollars;
  - time is ISO-8601 in UTC;
  - durations are integer milliseconds or frames;
  - files are referenced by asset hash, never by URL, since a URL belongs to delivery.
- **Stored events are never rewritten.** New fields are optional additions. An incompatible change is a new event type, read through an upcaster in `readEvent(raw)`.

## Alternatives

- **Snapshots of the whole film in every event.** Rejected: duplicated state that grows with the film, and no clear fact.
- **Commands stored as events.** Rejected: replay would re-run business logic, which drifts as the code changes.
- **Floating-point dollars.** Rejected: `0.1 * 3` is `0.30000000000000004`, and a sum of dozens of steps would not match its quote.
- **A hand-written DTO for the browser.** Rejected: the browser runs the same pure model, so a second shape would be a second truth.

## Consequences

- **The event types are a public contract of the library,** versioned by these rules.
- **The browser loads the pure entry point of the library** to apply events and quote revisions locally.
