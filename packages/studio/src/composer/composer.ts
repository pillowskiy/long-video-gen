import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec, Cut, Join } from '#codec.ts';
import type { Asset, Output, Probe, Thumbnails } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { DebugStep, FilmStep, JudgeStep } from '#film/steps.ts';

import { type Clip, cutsFor, LEVELLING, rampFor } from './cuts.ts';
import { judge } from './judge.ts';
import {
  bedOf,
  levelsOf,
  MEASURED,
  measurePictures,
  type Measures,
  measuresSchema,
} from './measures.ts';
import { debugFrames } from './panel.ts';
import { scratch } from './scratch.ts';
import { bandsOf } from './spectrum.ts';

export type ComposerOptions = {
  /** The scrubber's sheet: thumbnails this wide, this many to a row, at most this many. */
  thumbnails: { width: number; columns: number; most: number };
};

export const composerDefaults: ComposerOptions = {
  thumbnails: { width: 160, columns: 10, most: 200 },
};

/**
 * Makes a film from its made clips in three steps, each from its own inputs: it joins them, it
 * measures the film and judges every seam and part, and it draws the debug film.
 */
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
    const levelled = await this.#levelled(cuts);

    const asset = await this.#encoded('film.mp4', (out) => this.#codec.join(levelled, out));
    const film = await this.#assets.path(asset);
    const probe = await this.#codec.probe(film);
    const thumbnails = await this.#thumbnails(film, probe);

    return { kind: 'film', asset, probe, starts, thumbnails };
  }

  async judge(step: JudgeStep, state: FilmState): Promise<Output> {
    const made = this.#film(step.request.film, state);
    const film = await this.#assets.path(made.asset);

    const measures = await this.#measure(film, made.probe);
    const verdicts = judge(measures, made.starts, step.request.thresholds);
    const bytes = new TextEncoder().encode(JSON.stringify(measures));
    const kept: Asset = await this.#assets.put({ bytes }, 'application/json');

    return { kind: 'verdicts', measures: kept, ...verdicts };
  }

  async debug(step: DebugStep, state: FilmState): Promise<Output> {
    const made = this.#film(step.request.film, state);
    const judged = state.steps[step.request.judge];
    if (judged?.state !== 'made' || judged.output.kind !== 'verdicts')
      throw new Error(`the film ${step.request.film} is not judged`);

    const { measures: kept, seams, parts } = judged.output;
    const film = await this.#assets.path(made.asset);
    const path = await this.#assets.path(kept);
    const text = await readFile(path, 'utf8');
    const measures = measuresSchema.parse(JSON.parse(text));

    const pictures = this.#codec.frames(film, step.request.width, 'rgb');
    const frames = debugFrames(pictures, measures, { seams, parts });
    const asset = await this.#encoded('debug.mp4', (out) =>
      this.#codec.encode(frames, made.probe.fps, film, out),
    );
    return { kind: 'debug', asset };
  }

  /** Each clip's sound after the first starts on the ramp that meets the level the clip before ends on. */
  async #levelled(join: Join): Promise<Join> {
    if (!join.sound) return join;

    const edges = await Promise.all(join.cuts.map((cut) => this.#edges(cut)));
    const cuts = join.cuts.map((cut, index): Cut => {
      const before = edges[index - 1];
      const after = edges[index];
      const level = before && after ? rampFor(before.end, after.start) : undefined;
      return level ? { ...cut, sound: { ...cut.sound, level } } : cut;
    });
    return { ...join, cuts };
  }

  /** The level of the sound a cut keeps, at its start and at its end. */
  async #edges({ path, sound }: Cut): Promise<{ start: number; end: number }> {
    const { rate } = MEASURED;
    const { window, slice, quantile } = LEVELLING;
    const at = (seconds: number) => Math.round(seconds * rate);
    const samples = await this.#codec.sound(path, rate);
    const bed = { slice: at(slice), share: quantile };
    return {
      start: bedOf(samples, at(sound.from), at(sound.from + window), bed),
      end: bedOf(samples, Math.max(0, at(sound.to - window)), at(sound.to), bed),
    };
  }

  #film(key: string, state: FilmState) {
    const fact = state.steps[key];
    if (fact?.state !== 'made' || fact.output.kind !== 'film')
      throw new Error(`film ${key} is not made`);

    return fact.output;
  }

  async #measure(film: string, probe: Probe): Promise<Measures> {
    const { width, rate } = MEASURED;
    const pictures = await measurePictures(this.#codec.frames(film, width, 'grey'), probe.fps);

    const frames = pictures.change.length;
    const samples = await this.#sound(film, probe);
    const sound = levelsOf(samples, rate, probe.fps, frames);
    return { ...pictures, sound, bands: bandsOf(samples, rate, probe.fps, frames) };
  }

  #sound(film: string, probe: Probe): Promise<Float32Array> {
    const heard = probe.sound > 0;
    return heard ? this.#codec.sound(film, MEASURED.rate) : Promise.resolve(new Float32Array(0));
  }

  /** One frame a second, or fewer on a long film so the sheet stays within `most` thumbnails. */
  async #thumbnails(film: string, probe: Probe): Promise<Thumbnails> {
    const { width, columns, most } = this.#options.thumbnails;
    const seconds = probe.frames / probe.fps;
    const every = Math.max(1, Math.ceil(seconds / most));
    const count = Math.ceil(seconds / every);
    const height = Math.round((width * probe.height) / probe.width / 2) * 2;

    const sheet = { every, width, columns, count };
    const sprite = await this.#made('thumbnails.jpg', 'image/jpeg', (out) =>
      this.#codec.thumbnails(film, sheet, out),
    );
    return { sprite, height, ...sheet };
  }

  #encoded(name: string, make: (out: string) => Promise<void>): Promise<Asset> {
    return this.#made(name, 'video/mp4', make);
  }

  #made(name: string, mime: string, make: (out: string) => Promise<void>): Promise<Asset> {
    return scratch(async (directory) => {
      const out = join(directory, name);
      await make(out);
      return this.#assets.put({ path: out }, mime);
    });
  }
}
