import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Codec } from '#codec.ts';
import { DiskAssets } from '#disk/disk-assets.ts';
import { FfmpegCodec } from '#ffmpeg/ffmpeg-codec.ts';
import type { Description } from '#film/description.ts';
import type { FilmEvent, Until } from '#film/events.ts';
import { Film, type Revision } from '#film/film.ts';
import type { Profile } from '#models/profile.ts';
import type { Thresholds } from '#models/thresholds.ts';
import { fromUsd, type Micros } from '#money.ts';
import type { Overrides } from '#options.ts';
import { draft, render, resume } from '#render/render.ts';
import {
  animating,
  composing,
  debugging,
  drawing,
  framing,
  judging,
  type Stages,
  writing,
} from '#render/stages.ts';
import { FakeClock, FakeEngine, type Script, testProfile } from '#testing/index.ts';

import { IDEA } from './changes.dsl.ts';

/** Films made on the stand-in provider, the real ffmpeg and a disk of their own, with one film's history. */
export function scene({
  script,
  profile = testProfile(),
  overrun = 0,
  codec = new FfmpegCodec(),
}: { script?: Script; profile?: Profile; overrun?: number; codec?: Codec } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'long-video-scene-'));
  const fal = new FakeEngine({
    directory: join(directory, 'fal'),
    overrun,
    ...(script ? { script } : {}),
  });
  const assets = new DiskAssets(join(directory, 'assets'));
  const stages: Stages = {
    writer: writing(fal, assets),
    reference: drawing(fal, assets),
    keyframe: drawing(fal, assets),
    segment: animating(fal, assets, codec),
    frame: framing(codec, assets),
    tail: framing(codec, assets),
    sound: framing(codec, assets),
    film: composing(codec, assets),
    judge: judging(codec, assets),
    debug: debugging(codec, assets),
  };
  const options: Overrides = { clock: new FakeClock(), concurrency: 4, poll: { every: 1_000 } };
  const history: FilmEvent[] = [];

  const keep = async (events: AsyncIterable<FilmEvent>) => {
    for await (const event of events) history.push(event);
  };
  let current = profile;
  const film = (): Film => Film.replay(history, current);

  const person = {
    drafts: (seconds = IDEA.seconds) =>
      keep(draft({ ...IDEA, seconds }, current, stages, { budget: fromUsd(1), options })),

    renders: (budget: Micros = fromUsd(10), until: Until = 'film') =>
      keep(render(film(), stages, { budget, until, options })),

    /** Proposes a change of the description and sees its price; nothing is applied. */
    considers: (change: (description: Description) => Description): Revision =>
      film().revise(change(film().description)),

    applies: (revision: Revision) => {
      history.push(...revision.events);
    },
  };

  /** The app that consumes renders, starting a film's run again where its history ended. */
  const resumes = () => keep(resume(film(), stages, { options }));

  /** The app that serves the profile, changing its settings for every film made on it. */
  const app = {
    calibrates: (thresholds: Thresholds) => {
      current = { ...current, thresholds };
    },
    asksForDebugFilms: (width: number) => {
      current = { ...current, debug: { width } };
    },
  };

  return { fal, stages, options, history, film, person, app, keep, resumes, profile, assets };
}
