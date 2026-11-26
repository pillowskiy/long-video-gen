import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec, Cut } from '#codec.ts';
import type { Measures, Output } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { FilmStep } from '#film/steps.ts';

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
    const clips = step.request.clips.map((clip) => {
      const fact = state.steps[clip];
      if (fact?.state !== 'made' || fact.output.kind !== 'clip')
        throw new Error(`clip ${clip} is not made`);

      return fact.output;
    });

    const [opening] = clips;
    if (!opening) throw new Error('a film needs at least one clip');

    const { fps } = opening.probe;
    const cuts: Cut[] = await Promise.all(
      clips.map(async (clip, index) => {
        const path = await this.#assets.path(clip.asset);
        return { path, dropFirst: index > 0 };
      }),
    );

    // Where each segment starts in the film, counted in the film's frames.
    const starts: number[] = [];
    let frame = 0;
    clips.forEach((clip, index) => {
      starts.push(frame);
      const frames = Math.round((clip.probe.frames * fps) / clip.probe.fps);
      frame += frames - (index > 0 ? 1 : 0);
    });

    return scratch(async (directory) => {
      const out = join(directory, 'film.mp4');
      await this.#codec.join(cuts, fps, out);

      const asset = await this.#assets.put({ path: out }, 'video/mp4');
      const stored = await this.#assets.path(asset);
      const probe = await this.#codec.probe(stored);
      return { kind: 'film', asset, probe, starts };
    });
  }
}
