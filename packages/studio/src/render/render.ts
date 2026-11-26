import type { Produced } from '#engine.ts';
import type { Idea } from '#film/description.ts';
import type { Asset, FilmEvent, Until } from '#film/events.ts';
import { Film } from '#film/film.ts';
import { toSeed } from '#film/keys.ts';
import type { Work } from '#film/next.ts';
import { modelFor, priceStep } from '#film/quote.ts';
import type { LocalStep, PaidStep, StepKey } from '#film/steps.ts';
import { checkProfile, type Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';
import { type Options, type Overrides, withDefaults } from '#options.ts';

import { recordBroken, recordFailure, recordMade, recordReading, recordSend } from './outcomes.ts';
import type { Reading, Stages } from './stages.ts';

/** How one run goes: what aborts it, and options over the defaults. */
export type RunOptions = { signal?: AbortSignal; options?: Overrides };

type Observation = { key: StepKey; events: FilmEvent[] };

type Pending = { sending: boolean; done: Promise<Observation> };

const reasonFor = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * One run of a film's flow, iterated once as the facts it records. It yields every fact before
 * acting on it: a request is sent only after the consumer has pulled past its `step-sending`. So
 * the consumer stores each event before it pulls the next one, with no read-ahead and no second reader.
 */
export class Render implements AsyncIterable<FilmEvent> {
  readonly #film: Film;
  readonly #opening: FilmEvent[];
  readonly #stages: Stages;
  readonly #options: Options;
  readonly #signal: AbortSignal | undefined;
  #iterated = false;

  constructor(film: Film, opening: FilmEvent[], stages: Stages, run: RunOptions = {}) {
    this.#film = film;
    this.#opening = opening;
    this.#stages = stages;
    this.#options = withDefaults(run.options);
    this.#signal = run.signal;
  }

  [Symbol.asyncIterator](): AsyncGenerator<FilmEvent> {
    // A second iteration would start from the same history and send its requests again.
    if (this.#iterated) throw new Error('a render is iterated once');
    this.#iterated = true;

    return this.#flow();
  }

  async *#flow(): AsyncGenerator<FilmEvent> {
    let film = this.#film;
    const { clock } = this.#options;

    for (const event of [...this.#opening, ...this.#interrupted(film)]) {
      yield event;
      film = film.apply(event);
    }

    const pending = new Map<StepKey, Pending>();
    for (;;) {
      const stopping = this.#signal?.aborted ?? false;
      if (stopping) {
        // Reads and local work are dropped; a send in flight is awaited so its request id is not lost.
        for (const [key, work] of pending) if (!work.sending) pending.delete(key);
        if (pending.size === 0) return;
      } else {
        const planned = film.next(clock.now(), this.#options);
        for (const event of planned.events) {
          yield event;
          film = film.apply(event);
        }

        for (const work of planned.work) {
          if (pending.has(work.step.key)) continue;
          pending.set(work.step.key, {
            sending: work.do === 'send',
            done: this.#perform(work, film),
          });
        }

        if (pending.size === 0) {
          if (planned.wake === undefined) return;

          await clock.sleep(planned.wake - clock.now(), this.#signal);
          continue;
        }
      }

      const observation = await Promise.race([...pending.values()].map((work) => work.done));
      pending.delete(observation.key);
      for (const event of observation.events) {
        yield event;
        film = film.apply(event);
      }
    }
  }

  /** A send a previous run left without a request id cannot be trusted either way. */
  #interrupted(film: Film): FilmEvent[] {
    return Object.entries(film.state.steps).flatMap(([key, fact]): FilmEvent[] =>
      fact.state === 'sending'
        ? [
            {
              type: 'step-unknown',
              data: {
                key,
                attempt: fact.attempt,
                reason: 'the run stopped before the request id was stored',
              },
            },
          ]
        : [],
    );
  }

  #at(): string {
    return new Date(this.#options.clock.now()).toISOString();
  }

  async #perform(work: Work, film: Film): Promise<Observation> {
    const { key } = work.step;
    switch (work.do) {
      case 'send': {
        const events = await this.#send(work.step, work.attempt, film);
        return { key, events };
      }
      case 'poll': {
        const events = await this.#poll(work.step, work.attempt, work.requestId, film);
        return { key, events };
      }
      case 'make': {
        const events = await this.#make(work.step, work.attempt, film);
        return { key, events };
      }
    }
  }

  async #inputs(step: PaidStep, film: Film): Promise<Record<StepKey, string>> {
    const { assets } = this.#stages[step.kind];
    const entries = await Promise.all(
      step.inputs.map(async (input) => {
        const fact = film.state.steps[input];
        const file =
          fact?.state === 'made' && 'asset' in fact.output ? fact.output.asset : undefined;
        if (!file) throw new Error(`input ${input} is not a made file`);

        const path = await assets.path(file);
        return [input, path] as const;
      }),
    );
    return Object.fromEntries(entries);
  }

  /** A file is kept as it came; a text is kept as the JSON it should be. */
  #keep(step: PaidStep, produced: Produced): Promise<Asset> {
    const { assets } = this.#stages[step.kind];
    if (produced.kind === 'file') return assets.put(produced.source, produced.mime);

    const bytes = new TextEncoder().encode(produced.text);
    return assets.put({ bytes }, 'application/json');
  }

  async #send(step: PaidStep, attempt: number, film: Film): Promise<FilmEvent[]> {
    const { profile } = film;
    let files: Record<StepKey, string>;
    try {
      files = await this.#inputs(step, film);
    } catch (error) {
      return recordBroken(step.key, attempt, reasonFor(error), this.#at());
    }

    // Past this line a request may have reached the provider, so a throw is an unknown outcome.
    try {
      const sent = await this.#stages[step.kind].engine.send({
        step,
        model: modelFor(step, profile),
        seed: toSeed(step.key),
        files,
      });
      return recordSend(step, attempt, sent, priceStep(step, profile), this.#at());
    } catch (error) {
      return recordSend(
        step,
        attempt,
        { outcome: 'unknown', reason: reasonFor(error) },
        0,
        this.#at(),
      );
    }
  }

  async #poll(
    step: PaidStep,
    attempt: number,
    requestId: string,
    film: Film,
  ): Promise<FilmEvent[]> {
    const { profile } = film;
    const stage = this.#stages[step.kind];
    await this.#options.clock.sleep(this.#options.poll.every, this.#signal);

    let checked;
    try {
      checked = await stage.engine.check(step, modelFor(step, profile), requestId);
    } catch {
      // Reading a status costs nothing and changes nothing, so the next poll asks again.
      return [];
    }

    const price = priceStep(step, profile);
    if (checked.outcome === 'running') return [];
    if (checked.outcome === 'failed')
      return recordFailure(step, attempt, checked, price, this.#at());

    const { produced } = checked;
    let asset: Asset;
    try {
      asset = await this.#keep(step, produced);
    } catch {
      // The result is paid for and kept by the provider; the next poll fetches it again.
      return [];
    }

    let reading: Reading;
    try {
      const inputs = await this.#inputs(step, film);
      reading = await stage.inspect({ step, produced, asset, inputs, profile });
    } catch (error) {
      // A delivered result we cannot read will not read better on the next poll: the part fails, paid.
      return recordBroken(step.key, attempt, reasonFor(error), this.#at(), price);
    }

    return recordReading(step.key, attempt, reading, price, this.#at());
  }

  async #make(step: LocalStep, attempt: number, film: Film): Promise<FilmEvent[]> {
    try {
      const output = await this.#stages[step.kind].make(step, film.state);
      return recordMade(step.key, attempt, output, 0);
    } catch (error) {
      return recordBroken(step.key, attempt, reasonFor(error), this.#at());
    }
  }
}

/** Starts a film: the writer drafts its description from the idea, within a small budget of its own. */
export function draft(
  idea: Idea,
  profile: Profile,
  stages: Stages,
  { budget, ...run }: RunOptions & { budget: Micros },
): Render {
  const problems = checkProfile(profile);
  if (problems.length > 0)
    throw new Error(`unusable profile ${profile.name}: ${problems.join('; ')}`);

  const film = Film.blank(profile);
  const opening = film.decide({ type: 'draft', idea, profile: profile.name, budget });
  return new Render(film, opening, stages, run);
}

/** Starts the writer again on the next take, for a film whose draft did not come. */
export function redraft(
  film: Film,
  stages: Stages,
  { budget, ...run }: RunOptions & { budget: Micros },
): Render {
  return new Render(film, film.decide({ type: 'redraft', budget }), stages, run);
}

export function render(
  film: Film,
  stages: Stages,
  { budget, until = 'film', ...run }: RunOptions & { budget: Micros; until?: Until },
): Render {
  return new Render(film, film.decide({ type: 'render', budget, until }), stages, run);
}

/** Picks a film's run up where its history ended, after a restart or a command. */
export function resume(film: Film, stages: Stages, run: RunOptions = {}): Render {
  return new Render(film, [], stages, run);
}
