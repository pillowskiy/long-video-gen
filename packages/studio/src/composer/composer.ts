import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import type { Output } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { FilmStep } from '#film/steps.ts';

import { type Clip, cutsFor } from './cuts.ts';
import { scratch } from './scratch.ts';

/** Joins the made clips of a film into one video. */
export class Composer {
  readonly #codec: Codec;
  readonly #assets: Assets;

  constructor(codec: Codec, assets: Assets) {
    this.#codec = codec;
    this.#assets = assets;
  }

  async compose(step: FilmStep, state: FilmState): Promise<Output> {
    const clips = await Promise.all(
      step.request.clips.map(async (key): Promise<Clip> => {
        const fact = state.steps[key];
        if (fact?.state !== 'made' || fact.output.kind !== 'clip')
          throw new Error(`clip ${key} is not made`);

        const path = await this.#assets.path(fact.output.asset);
        return { path, probe: fact.output.probe };
      }),
    );
    const { join: cuts, starts } = cutsFor(clips, step.request.repeats);

    return scratch(async (directory) => {
      const out = join(directory, 'film.mp4');
      await this.#codec.join(cuts, out);

      const asset = await this.#assets.put({ path: out }, 'video/mp4');
      const stored = await this.#assets.path(asset);
      const probe = await this.#codec.probe(stored);
      return { kind: 'film', asset, probe, starts };
    });
  }
}
