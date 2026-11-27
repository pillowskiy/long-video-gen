import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { serve } from '@hono/node-server';
import type { Engine, Profile } from '@long-video/studio';
import {
  falDefaults,
  FalEngine,
  falProfiles,
  FalStorage,
  falStorageDefaults,
} from '@long-video/studio/fal';
import { FakeEngine, testExtend, testProfile } from '@long-video/studio/testing';
import { pino } from 'pino';

import { createApp } from './app.ts';
import { compose } from './compose.ts';

// The one place that reads the environment; `--fake` runs on the stand-in provider, for free.
const { env } = process;
const { values } = parseArgs({ options: { fake: { type: 'boolean', default: false } } });
const fake = values.fake;

const logger = pino({
  level: env.LOG_LEVEL ?? 'info',
  ...(env.NODE_ENV === 'production' ? {} : { transport: { target: 'pino-pretty' } }),
});

const port = Number(env.PORT ?? 8787);
// The stand-in's films live apart, so the real API never meets a film made on its profile.
const directory = resolve(env.DATA_DIR ?? (fake ? '.data/fake' : '.data'));
mkdirSync(directory, { recursive: true });

/** What generates, and the profiles films are made with on it. */
function provider(): { engine: Engine; profiles: Profile[] } {
  if (fake) {
    const engine = new FakeEngine({
      directory: join(directory, 'fal'),
      size: { width: 320, height: 180 },
    });
    // Five-second segments, so a demo film has a handful of parts rather than one per second; as
    // with fal, the profile that continues by extend comes first.
    const clip = testProfile({ segment: 5 });
    const extend = testProfile({
      name: 'test-extend',
      segment: 5,
      motion: 2,
      models: { ...clip.models, segment: testExtend },
    });
    return { engine, profiles: [extend, clip] };
  }

  const credentials = env.FAL_KEY;
  if (!credentials) throw new Error('FAL_KEY is not set; run with --fake to use the stand-in');

  const upload = new FalStorage({ credentials, rest: env.FAL_REST_URL ?? falStorageDefaults.rest });
  const queue = env.FAL_QUEUE_URL ?? falDefaults.queue;
  return { engine: new FalEngine({ credentials, queue, upload }), profiles: falProfiles };
}

// DEBUG_FILM_WIDTH has every profile also make a debug film this many pixels wide, measures under it.
const debugWidth = Number(env.DEBUG_FILM_WIDTH ?? 0);
const debug: Profile['debug'] = debugWidth > 0 ? { width: debugWidth } : false;
const { engine, profiles } = provider();

const api = compose({
  engine,
  profiles: profiles.map((profile) => ({ ...profile, debug })),
  directory,
  logger,
});
await api.resume();

const server = serve({ fetch: createApp(api.services).fetch, port }, (info) => {
  logger.info(
    { port: info.port, data: directory, engine: fake ? 'fake' : 'fal', debug: debugWidth },
    'listening',
  );
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'stopping');
  server.close();
  await api.close();
  process.exit(0);
}
process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
