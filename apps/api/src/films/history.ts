import { Film, type FilmEvent } from '@long-video/studio';

import { NotFound } from '../errors.ts';
import type { Logger } from '../logger.ts';
import type { EventStore } from '../store/event-store.ts';
import type { FilmSummaries } from '../store/film-summaries.ts';
import type { Stream, Subscription } from '../stream/stream.ts';
import type { ProfileLookup } from './routes.ts';
import { summarize } from './summary.ts';

export type HistoryParts = {
  store: EventStore;
  summaries: FilmSummaries;
  profiles: ProfileLookup;
  stream: Stream<Film>;
  logger: Logger;
};

/** The step an event is about, and the money it moves, for one line of the log. */
function factOf(event: FilmEvent): Record<string, unknown> {
  switch (event.type) {
    case 'step-sending':
      return {
        key: event.data.step.key,
        attempt: event.data.attempt,
        reserved: event.data.reserved,
      };
    case 'step-made':
    case 'step-resolved':
      return { key: event.data.key, attempt: event.data.attempt, cost: event.data.cost };
    case 'step-failed': {
      const { key, attempt, kind, reason, cost } = event.data;
      return { key, attempt, failure: kind, reason, cost };
    }
    case 'step-submitted':
      return { key: event.data.key, attempt: event.data.attempt };
    case 'step-unknown':
      return { key: event.data.key, attempt: event.data.attempt, reason: event.data.reason };
    default:
      return {};
  }
}

/** Films as their stored histories make them: read one, list them all, record what happens next. */
export class History {
  readonly #store: EventStore;
  readonly #summaries: FilmSummaries;
  readonly #profiles: ProfileLookup;
  readonly #stream: Stream<Film>;
  readonly #logger: Logger;

  constructor({ store, summaries, profiles, stream, logger }: HistoryParts) {
    this.#store = store;
    this.#summaries = summaries;
    this.#profiles = profiles;
    this.#stream = stream;
    this.#logger = logger;
  }

  async read(id: string): Promise<Film> {
    const events = await this.#store.load(id);
    const [start] = events;
    if (start?.type !== 'film-started') throw new NotFound(`film ${id}`);

    const profile = this.#profiles.find(start.data.profile);
    if (!profile) throw new Error(`film ${id} is made with ${start.data.profile}, not served here`);

    return Film.replay(events, profile);
  }

  /** Every film, replayed from its history. */
  async list(): Promise<{ id: string; film: Film }[]> {
    const heads = await this.#store.heads();
    return Promise.all(
      heads.map(async ({ film: id }) => {
        const film = await this.read(id);
        return { id, film };
      }),
    );
  }

  /**
   * Stores events after the version the film was read at, with the film's new summary in the same
   * commit, and gives the film they make. Every stored event passes here, so here each is logged
   * and the new film is published to whoever watches it.
   */
  async record(id: string, film: Film, events: FilmEvent[]): Promise<Film> {
    if (events.length === 0) return film;

    const after = events.reduce((each, event) => each.apply(event), film);
    await this.#store.append(id, film.state.version, events, summarize(id, after));

    const kinds = new Map(after.view().parts.map((part) => [part.key, part.kind]));
    for (const event of events) {
      const fact = factOf(event);
      const step = typeof fact.key === 'string' ? kinds.get(fact.key) : undefined;
      this.#logger.info({ film: id, type: event.type, step, ...fact }, 'stored');
    }

    this.#stream.publish(id, after);
    return after;
  }

  /** Films stored as their new versions are recorded, from now on. */
  watch(id: string): Subscription<Film> {
    return this.#stream.subscribe(id);
  }

  /** Puts back each summary that is missing or behind its film's history; it is derived, so it can be. */
  async rebuild(): Promise<void> {
    const heads = await this.#store.heads();
    const summaries = await this.#summaries.list();
    const kept = new Map(summaries.map((summary) => [summary.id, summary.version]));

    for (const head of heads) {
      const isCurrent = (kept.get(head.film) ?? 0) >= head.version;
      if (isCurrent) continue;

      const film = await this.read(head.film);
      await this.#summaries.save({ ...summarize(head.film, film), updated: head.updated });
      this.#logger.info({ film: head.film, version: head.version }, 'summary rebuilt');
    }
  }
}
