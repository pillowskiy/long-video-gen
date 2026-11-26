import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import type { Measures, Output } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { FilmStep } from '#film/steps.ts';

import { type Clip, cutsFor } from './cuts.ts';

async function scratch<T>(work: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'long-video-'));
  try {
    return await work(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Joins clips into a film and judges how a clip meets the keyframes it was asked to join at. */
export class Composer {
  readonly #codec: Codec;
  readonly #assets: Assets;

  constructor(codec: Codec, assets: Assets) {
    this.#codec = codec;
    this.#assets = assets;
  }

  /** How closely a clip's first and last frames match the keyframes it was asked to start and end on. */
  measure(clip: string, opening: string, closing: string): Promise<Measures> {
    return scratch(async (directory) => {
      const first = join(directory, 'first.png');
      const last = join(directory, 'last.png');
      await this.#codec.frame(clip, 'first', first);
      await this.#codec.frame(clip, 'last', last);

      const start = await this.#codec.similarity(first, opening);
      const end = await this.#codec.similarity(last, closing);
      return { start, end };
    });
  }

  /**
   * The film from its made clips, in order and whole: a clip ends on its keyframe even when the
   * model runs past the length asked for, so only the repeated first frame of each later clip goes.
   */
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
    const { join: cuts, starts } = cutsFor(clips, 0);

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
