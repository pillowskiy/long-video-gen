import { randomUUID } from 'node:crypto';

import {
  type Description,
  Film,
  type FilmEvent,
  type Idea,
  type Micros,
  type Profile,
  type Quote,
  Refusal,
  type StepKey,
} from '@long-video/studio';

import { StaleRevision } from '../errors.ts';
import type { FilmSummaries } from '../store/film-summaries.ts';
import type { FilmChanges } from '../stream/routes.ts';
import type { Subscription } from '../stream/stream.ts';
import type { History } from './history.ts';
import type { FilmBody, FilmUseCases } from './routes.ts';
import type { FilmSummary } from './summary.ts';

/** How films reach their flows: a command runs alone on its film, and a new film's flow starts. */
export interface FilmFlows {
  /** Runs a command on the film while its flow is halted, stores what it decides, and gives the film after. */
  change(id: string, decide: (film: Film) => FilmEvent[]): Promise<Film>;
  /** Runs the film's flow while it has work, unless one already runs. */
  follow(id: string, film: Film): void;
}

export type FilmsParts = { history: History; flows: FilmFlows; summaries: FilmSummaries };

function toBody(id: string, film: Film): FilmBody {
  const { stage } = film.state;
  const description = stage.kind === 'described' ? stage.description : null;
  return { id, description, view: film.view() };
}

/** The body of each newer version of a film, starting with the one it has now. */
async function* newer(
  id: string,
  first: Film,
  changes: Subscription<Film>,
): AsyncGenerator<FilmBody> {
  yield toBody(id, first);

  let { version } = first.state;
  for await (const film of changes) {
    if (film.state.version <= version) continue;

    version = film.state.version;
    yield toBody(id, film);
  }
}

/** What the person does with films: starts one, reads it, prices and applies a change, settles a doubt. */
export class Films implements FilmUseCases, FilmChanges {
  readonly #history: History;
  readonly #flows: FilmFlows;
  readonly #summaries: FilmSummaries;

  constructor({ history, flows, summaries }: FilmsParts) {
    this.#history = history;
    this.#flows = flows;
    this.#summaries = summaries;
  }

  async start(idea: Idea, profile: Profile, budget: Micros): Promise<string> {
    const id = randomUUID();
    const blank = Film.blank(profile);
    const events = blank.decide({ type: 'draft', idea, profile: profile.name, budget });
    const film = await this.#history.record(id, blank, events);
    this.#flows.follow(id, film);
    return id;
  }

  list(): Promise<FilmSummary[]> {
    return this.#summaries.list();
  }

  async read(id: string): Promise<FilmBody> {
    const film = await this.#history.read(id);
    return toBody(id, film);
  }

  async watch(id: string): Promise<Subscription<FilmBody>> {
    // Subscribed before reading, so no change between the two is missed.
    const changes = this.#history.watch(id);
    try {
      const now = await this.#history.read(id);
      return { [Symbol.asyncIterator]: () => newer(id, now, changes), close: changes.close };
    } catch (error) {
      changes.close();
      throw error;
    }
  }

  async quote(id: string, description: Description): Promise<{ affects: StepKey[]; quote: Quote }> {
    const film = await this.#history.read(id);
    const { affects, quote } = film.revise(description);
    return { affects, quote };
  }

  async revise(id: string, description: Description, expectedVersion: number): Promise<FilmBody> {
    const film = await this.#flows.change(id, (current) => {
      try {
        return current.revise(description, expectedVersion).events;
      } catch (error) {
        const stale = error instanceof Refusal && error.kind === 'stale';
        if (stale) throw new StaleRevision(current.revise(description).quote);
        throw error;
      }
    });
    return toBody(id, film);
  }

  async redraft(id: string, budget: Micros): Promise<void> {
    await this.#flows.change(id, (film) => film.decide({ type: 'redraft', budget }));
  }

  async resolve(id: string, key: StepKey, charged: boolean): Promise<FilmBody> {
    const film = await this.#flows.change(id, (current) => current.resolve(key, charged));
    return toBody(id, film);
  }
}
