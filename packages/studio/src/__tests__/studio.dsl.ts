import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Codec } from '#codec.ts';
import { DiskAssets } from '#disk/disk-assets.ts';
import { FfmpegCodec } from '#ffmpeg/ffmpeg-codec.ts';
import type { Description } from '#film/description.ts';
import type { FilmEvent, Until } from '#film/events.ts';
import type { Film, Revision } from '#film/film.ts';
import type { Profile } from '#models/profile.ts';
import { fromUsd, type Micros } from '#money.ts';
import { Studio } from '#studio.ts';
import { FakeClock, FakeEngine, type Script, testProfile } from '#testing/index.ts';

import { IDEA } from './changes.dsl.ts';

/** A studio on the stand-in provider, the real ffmpeg and a disk of its own, with one film's history. */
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
  const studio = new Studio({
    engine: fal,
    codec,
    assets: new DiskAssets(join(directory, 'assets')),
    profiles: [profile],
    options: { clock: new FakeClock(), concurrency: 4, poll: { every: 1_000 } },
  });
  const history: FilmEvent[] = [];

  const keep = async (events: AsyncIterable<FilmEvent>) => {
    for await (const event of events) history.push(event);
  };
  const film = (): Film => studio.film(history);

  const person = {
    drafts: (seconds = IDEA.seconds) =>
      keep(studio.draft({ ...IDEA, seconds }, { profile: profile.name, budget: fromUsd(1) })),

    renders: (budget: Micros = fromUsd(10), until: Until = 'film') =>
      keep(studio.render(film(), { budget, until })),

    /** Proposes a change of the description and sees its price; nothing is applied. */
    considers: (change: (description: Description) => Description): Revision =>
      film().revise(change(film().description)),

    applies: (revision: Revision) => {
      history.push(...revision.events);
    },
  };

  return { fal, studio, history, film, person, keep, profile };
}
