import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import type { Composer } from '#composer/composer.ts';
import type { Engine, Produced } from '#engine.ts';
import type { Asset, FilmEvent, Output } from '#film/events.ts';
import type { Film } from '#film/film.ts';
import { toSeed } from '#film/keys.ts';
import type { Work } from '#film/next.ts';
import { modelFor, priceStep } from '#film/quote.ts';
import type { PaidStep, StepKey } from '#film/steps.ts';
import type { Options } from '#options.ts';

import { recordBroken, recordDraft, recordFailure, recordMade, recordSend } from './outcomes.ts';

/** What a render works with; the studio gives it. */
export type Workshop = {
  engine: Engine;
  codec: Codec;
  assets: Assets;
  composer: Composer;
  options: Options;
};

type Observation = { key: StepKey; events: FilmEvent[] };

type Pending = { sending: boolean; done: Promise<Observation> };

const reasonFor = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * One run of a film's flow, iterated as the facts it records. It yields every fact before acting
 * on it: a request is sent only after the consumer has pulled past its `step-sending`. So the
 * consumer stores each event before it pulls the next one, with no read-ahead and no second reader.
 */
export class Render implements AsyncIterable<FilmEvent> {
  readonly #film: Film;
  readonly #opening: FilmEvent[];
  readonly #workshop: Workshop;
  readonly #signal: AbortSignal | undefined;

  constructor(film: Film, opening: FilmEvent[], workshop: Workshop, signal?: AbortSignal) {
    this.#film = film;
    this.#opening = opening;
    this.#workshop = workshop;
    this.#signal = signal;
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<FilmEvent> {
    let film = this.#film;
    const { clock } = this.#workshop.options;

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
        const planned = film.next(clock.now(), this.#workshop.options);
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
    return new Date(this.#workshop.options.clock.now()).toISOString();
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
        try {
          const output = await this.#workshop.composer.compose(work.step, film.state);
          return { key, events: recordMade(key, 1, output, 0) };
        } catch (error) {
          return { key, events: recordBroken(key, 1, reasonFor(error), this.#at()) };
        }
      }
    }
  }

  async #inputs(step: PaidStep, film: Film): Promise<Record<StepKey, string>> {
    const entries = await Promise.all(
      step.inputs.map(async (input) => {
        const fact = film.state.steps[input];
        if (fact?.state !== 'made') throw new Error(`input ${input} is not made`);

        const path = await this.#workshop.assets.path(fact.output.asset);
        return [input, path] as const;
      }),
    );
    return Object.fromEntries(entries);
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
      const sent = await this.#workshop.engine.send({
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
    const { engine, options } = this.#workshop;
    const { profile } = film;
    await options.clock.sleep(options.poll.every, this.#signal);

    let checked;
    try {
      checked = await engine.check(step, modelFor(step, profile), requestId);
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
      asset = await this.#keep(produced);
    } catch {
      // The result is paid for and kept by the provider; the next poll fetches it again.
      return [];
    }

    let output: Output;
    try {
      output = await this.#inspect(step, produced, asset, film);
    } catch (error) {
      // A delivered result we cannot read will not read better on the next poll: the part fails, paid.
      return recordBroken(step.key, attempt, reasonFor(error), this.#at(), price);
    }

    if (step.kind === 'writer' && produced.kind === 'text') {
      return recordDraft(step, attempt, output, produced.text, profile, price, this.#at());
    }
    return recordMade(step.key, attempt, output, price);
  }

  #keep(produced: Produced): Promise<Asset> {
    const { assets } = this.#workshop;
    if (produced.kind === 'file') return assets.put(produced.source, produced.mime);

    const bytes = new TextEncoder().encode(produced.text);
    return assets.put({ bytes }, 'application/json');
  }

  async #inspect(step: PaidStep, produced: Produced, asset: Asset, film: Film): Promise<Output> {
    const { assets, codec, composer } = this.#workshop;
    if (produced.kind === 'text') return { kind: 'text', asset };
    if (step.kind !== 'segment') return { kind: 'image', asset };

    const clip = await assets.path(asset);
    const probe = await codec.probe(clip);
    const files = await this.#inputs(step, film);
    const opening = files[step.request.first];
    const closing = files[step.request.last];
    if (!opening || !closing)
      throw new Error(`segment ${step.key} has no keyframes to be measured against`);

    const measures = await composer.measure(clip, opening, closing);
    return { kind: 'clip', asset, probe, measures };
  }
}
