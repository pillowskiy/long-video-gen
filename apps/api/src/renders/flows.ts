import {
  type Film,
  type FilmEvent,
  type Micros,
  type Overrides,
  resume,
  type Stages,
  systemClock,
  type Until,
} from '@long-video/studio';

import type { FilmFlows } from '../films/films.ts';
import type { History } from '../films/history.ts';
import type { Logger } from '../logger.ts';
import { VersionConflict } from '../store/event-store.ts';
import type { RenderUseCases } from './routes.ts';

export type FlowsParts = {
  history: History;
  stages: Stages;
  options?: Overrides;
  logger: Logger;
};

type Flow = { controller: AbortController; done: Promise<void> };

// Waits between tries to store an event the store refused, in real time: the store is outside the flow's clock.
const STORE_RETRY = { first: 200, max: 10_000 };

/**
 * The one writer of each film: it runs the film's flow, at most one at a time, storing every event
 * before the flow pulls the next, and it runs the person's commands on a film one after another,
 * with the flow halted while a command is decided and stored.
 */
export class Flows implements FilmFlows, RenderUseCases {
  readonly #history: History;
  readonly #stages: Stages;
  readonly #options: Overrides;
  readonly #logger: Logger;
  readonly #flows = new Map<string, Flow>();
  readonly #turns = new Map<string, Promise<unknown>>();
  #closing = false;

  constructor({ history, stages, options = {}, logger }: FlowsParts) {
    this.#history = history;
    this.#stages = stages;
    this.#options = options;
    this.#logger = logger;
  }

  async start(id: string, budget: Micros, until: Until): Promise<void> {
    await this.change(id, (film) => film.decide({ type: 'render', budget, until }));
  }

  async stop(id: string): Promise<void> {
    await this.change(id, (film) => film.stop());
  }

  /** After a restart: every film with work left gets its flow back, and sends left without an id are settled. */
  async resume(): Promise<void> {
    const films = await this.#history.list();
    for (const { id, film } of films) this.follow(id, film);
  }

  change(id: string, decide: (film: Film) => FilmEvent[]): Promise<Film> {
    if (this.#closing) return Promise.reject(new Error('the API is stopping'));

    return this.#alone(id, async () => {
      await this.#halt(id);
      const film = await this.#history.read(id);
      try {
        const recorded = await this.#history.record(id, film, decide(film));
        this.follow(id, recorded);
        return recorded;
      } catch (error) {
        // Refused, conflicting or unstored, the command changed nothing; the flow goes on as it was.
        this.follow(id, film);
        throw error;
      }
    });
  }

  follow(id: string, film: Film): void {
    const needed = !this.#closing && !this.#flows.has(id) && film.hasWork();
    if (!needed) return;

    const controller = new AbortController();
    const done = this.#consume(id, film, controller.signal)
      .catch((error: unknown) => {
        // The film keeps its history; its flow comes back with the next command or restart.
        this.#logger.error({ film: id, err: error }, 'the flow stopped');
      })
      .finally(() => this.#flows.delete(id));
    this.#flows.set(id, { controller, done });
  }

  /** Stops for good: commands already running finish without starting a flow, then every flow halts. */
  async close(): Promise<void> {
    this.#closing = true;
    await Promise.all(this.#turns.values());
    await Promise.all([...this.#flows.keys()].map((id) => this.#halt(id)));
  }

  async #consume(id: string, film: Film, signal: AbortSignal): Promise<void> {
    let current = film;
    for await (const event of resume(film, this.#stages, { signal, options: this.#options })) {
      current = await this.#keep(id, current, event, signal);
    }
  }

  /**
   * Stores one event before the flow pulls the next, trying again while the store fails: until it
   * is stored the event lives only here, and a lost request id would hold a paid request as unknown.
   */
  async #keep(id: string, film: Film, event: FilmEvent, signal: AbortSignal): Promise<Film> {
    for (let wait = STORE_RETRY.first; ; wait = Math.min(STORE_RETRY.max, wait * 2)) {
      try {
        return await this.#history.record(id, film, [event]);
      } catch (error) {
        // Another writer means this flow's film is stale; a halt means no one waits for it.
        const hopeless = error instanceof VersionConflict || signal.aborted;
        if (hopeless) {
          this.#logger.error({ film: id, event, err: error }, 'an event was not stored');
          throw error;
        }

        this.#logger.error(
          { film: id, type: event.type, err: error, retryIn: wait },
          'an event was not stored; trying again',
        );
        await systemClock.sleep(wait, signal);
      }
    }
  }

  async #halt(id: string): Promise<void> {
    const flow = this.#flows.get(id);
    if (!flow) return;

    flow.controller.abort();
    await flow.done;
  }

  #alone<T>(id: string, work: () => Promise<T>): Promise<T> {
    const before = this.#turns.get(id) ?? Promise.resolve();
    const turn = before.then(work);
    this.#turns.set(
      id,
      turn.catch(() => undefined),
    );
    return turn;
  }
}
