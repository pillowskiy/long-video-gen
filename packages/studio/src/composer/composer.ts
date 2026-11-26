import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import type { Asset, Output, PartVerdict, Probe, SeamVerdict } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { FilmStep } from '#film/steps.ts';

import { type Clip, cutsFor } from './cuts.ts';
import { judge, thresholdDefaults, type Thresholds } from './judge.ts';
import { levelsOf, type MeasureOptions, measurePictures, type Measures } from './measures.ts';
import { debugFrames } from './panel.ts';
import { scratch } from './scratch.ts';

export type ComposerOptions = {
  measure: MeasureOptions;
  thresholds: Thresholds;
  /** Whether it also makes a debug film, and how many pixels wide; off by default. */
  debug: false | { width: number };
};

export const composerDefaults: ComposerOptions = {
  measure: { width: 576, rate: 32_000 },
  thresholds: thresholdDefaults,
  debug: false,
};

type Verdicts = { seams: SeamVerdict[]; parts: PartVerdict[] };

/** Joins the made clips of a film into one video, then measures it and judges every seam and part. */
export class Composer {
  readonly #codec: Codec;
  readonly #assets: Assets;
  readonly #options: ComposerOptions;

  constructor(codec: Codec, assets: Assets, options: Partial<ComposerOptions> = {}) {
    this.#codec = codec;
    this.#assets = assets;
    this.#options = { ...composerDefaults, ...options };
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

    const asset = await this.#encoded('film.mp4', (out) => this.#codec.join(cuts, out));
    const film = await this.#assets.path(asset);
    const probe = await this.#codec.probe(film);

    const measures = await this.#measure(film, probe);
    const verdicts = judge(measures, starts, this.#options.thresholds);
    const bytes = new TextEncoder().encode(JSON.stringify(measures));
    const kept: Asset = await this.#assets.put({ bytes }, 'application/json');
    const debug = await this.#debug(film, probe, measures, verdicts);

    return { kind: 'film', asset, probe, starts, ...verdicts, measures: kept, ...debug };
  }

  async #measure(film: string, probe: Probe): Promise<Measures> {
    const { width, rate } = this.#options.measure;
    const pictures = await measurePictures(this.#codec.frames(film, width, 'grey'), probe.fps);

    const frames = pictures.change.length;
    const samples = await this.#sound(film, probe);
    return { ...pictures, sound: levelsOf(samples, rate, probe.fps, frames) };
  }

  #sound(film: string, probe: Probe): Promise<Float32Array> {
    const heard = probe.sound > 0;
    return heard
      ? this.#codec.sound(film, this.#options.measure.rate)
      : Promise.resolve(new Float32Array(0));
  }

  /** The film again with a panel of its measures under it, when the composer is in debug mode. */
  async #debug(
    film: string,
    probe: Probe,
    measures: Measures,
    verdicts: Verdicts,
  ): Promise<{ debug?: Asset }> {
    const { debug } = this.#options;
    if (!debug) return {};

    const pictures = this.#codec.frames(film, debug.width, 'rgb');
    const frames = debugFrames(pictures, measures, verdicts);
    const asset = await this.#encoded('debug.mp4', (out) =>
      this.#codec.encode(frames, probe.fps, film, out),
    );
    return { debug: asset };
  }

  #encoded(name: string, make: (out: string) => Promise<void>): Promise<Asset> {
    return scratch(async (directory) => {
      const out = join(directory, name);
      await make(out);
      return this.#assets.put({ path: out }, 'video/mp4');
    });
  }
}
