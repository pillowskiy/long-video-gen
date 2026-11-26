import { join } from 'node:path';

import {
  animating,
  type ComposerOptions,
  composing,
  debugging,
  drawing,
  type Engine,
  type Film,
  framing,
  judging,
  type Overrides,
  type Profile,
  type Stages,
  writing,
} from '@long-video/studio';
import { DiskAssets } from '@long-video/studio/disk';
import { FfmpegCodec } from '@long-video/studio/ffmpeg';

import type { Services } from './app.ts';
import { Films } from './films/films.ts';
import { History } from './films/history.ts';
import type { Logger } from './logger.ts';
import { Profiles } from './profiles/profiles.ts';
import { Flows } from './renders/flows.ts';
import { Database } from './store/database.ts';
import { SqliteEventStore } from './store/sqlite-event-store.ts';
import { SqliteFilmSummaries } from './store/sqlite-film-summaries.ts';
import { Stream } from './stream/stream.ts';

/** What differs between the running API and a test of it. */
export type Config = {
  /** What generates, and the profiles films are made with on it. */
  engine: Engine;
  profiles: Profile[];
  /** Where the database and the assets live. */
  directory: string;
  logger: Logger;
  /** The flows' options over the library's defaults, such as a test's clock. */
  options?: Overrides;
  /** How long a write waits for a locked database, in milliseconds. */
  busyTimeout?: number;
  /** The composer's options over the library's defaults, such as the thumbnails' size. */
  composer?: Partial<ComposerOptions>;
};

export type Composition = {
  services: Services;
  /** Rebuilds the film list where it is behind, then gives each film with work left its flow back. */
  resume(): Promise<void>;
  /** Halts every flow after its sends in flight are stored, then closes the database. */
  close(): Promise<void>;
};

/** Builds the API's parts on one database and one directory of assets. */
export function compose({
  engine,
  profiles,
  directory,
  logger,
  options = {},
  busyTimeout,
  composer = {},
}: Config): Composition {
  const assets = new DiskAssets(join(directory, 'assets'));
  const codec = new FfmpegCodec();
  const stages: Stages = {
    writer: writing(engine, assets),
    reference: drawing(engine, assets),
    keyframe: drawing(engine, assets),
    segment: animating(engine, assets, codec),
    frame: framing(codec, assets),
    tail: framing(codec, assets),
    sound: framing(codec, assets),
    film: composing(codec, assets, composer),
    judge: judging(codec, assets),
    debug: debugging(codec, assets),
  };

  const database = new Database(
    join(directory, 'events.sqlite'),
    busyTimeout === undefined ? {} : { busyTimeout },
  );
  const summaries = new SqliteFilmSummaries(database);
  const store = new SqliteEventStore(database, summaries);
  const served = new Profiles(profiles);
  const history = new History({
    store,
    summaries,
    profiles: served,
    stream: new Stream<Film>(),
    logger,
  });
  const flows = new Flows({ history, stages, options, logger });
  const films = new Films({ history, flows, summaries });

  return {
    services: { films, renders: flows, profiles: served, assets, logger },
    async resume() {
      await history.rebuild();
      await flows.resume();
    },
    async close() {
      await flows.close();
      database.close();
    },
  };
}
