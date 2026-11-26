import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  type Description,
  type Engine,
  fromUsd,
  type Idea,
  type Micros,
  type Until,
} from '@long-video/studio';
import { FakeClock, FakeEngine, type Script, testProfile } from '@long-video/studio/testing';
import { testClient } from 'hono/testing';

import { createApp } from '../app.ts';
import { compose } from '../compose.ts';
import type { FilmBody } from '../films/routes.ts';
import type { Logger } from '../logger.ts';

export const IDEA: Idea = {
  text: 'a fox crosses a frozen river at dawn',
  seconds: 2,
  aspect: '16:9',
};

export type Line = { level: string; message: string } & Record<string, unknown>;

/** Reads a server-sent stream as the film bodies it carries. */
async function* filmsIn(response: Response): AsyncGenerator<FilmBody> {
  if (!response.body) throw new Error('the stream has no body');

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;

      buffer += value;
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const data = block
          .split('\n')
          .filter((line) => line.startsWith('data: '))
          .map((line) => line.slice('data: '.length))
          .join('\n');
        const body: FilmBody = JSON.parse(data);
        yield body;
      }
    }
  } finally {
    await reader.cancel();
  }
}

/** The provider, slower: each POST reaches it only after a wait, in real time. */
const slowly = (engine: Engine, ms: number): Engine => ({
  send: async (dispatch) => {
    await sleep(ms);
    return engine.send(dispatch);
  },
  check: (step, model, requestId) => engine.check(step, model, requestId),
});

/**
 * The API on the stand-in provider, a temporary SQLite file and a disk of its own. It can be
 * rebuilt on the same files, while the provider, like fal, keeps the requests it accepted.
 */
export function world({ script, slow = 0 }: { script?: Script; slow?: number } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'long-video-api-'));
  const fal = new FakeEngine({ directory: join(directory, 'fal'), ...(script ? { script } : {}) });
  const logs: Line[] = [];
  const logger: Logger = {
    info: (fields, message) => logs.push({ level: 'info', message, ...fields }),
    warn: (fields, message) => logs.push({ level: 'warn', message, ...fields }),
    error: (fields, message) => logs.push({ level: 'error', message, ...fields }),
  };

  const build = () => {
    const composition = compose({
      engine: slow > 0 ? slowly(fal, slow) : fal,
      profiles: [testProfile()],
      directory,
      logger,
      options: { clock: new FakeClock(), poll: { every: 1_000 } },
      // A write that finds the database locked fails soon, so a test need not wait seconds for it.
      busyTimeout: 20,
    });
    return { client: testClient(createApp(composition.services)), composition };
  };
  let api = build();
  const films = () => api.client.api.films;

  const person = {
    async starts(idea: Idea = IDEA): Promise<string> {
      const response = await films().$post({ json: { idea, profile: 'test', budget: fromUsd(1) } });
      const { id } = await response.json();
      return id;
    },

    reads: (id: string) => films()[':id'].$get({ param: { id } }),

    lists: () => films().$get(),

    renders: (id: string, budget: Micros = fromUsd(10), until: Until = 'film') =>
      films()[':id'].renders.$post({ param: { id }, json: { budget, until } }),

    quotes: (id: string, description: Description) =>
      films()[':id'].quote.$post({ param: { id }, json: { description } }),

    revises: (id: string, description: Description, expectedVersion: number) =>
      films()[':id'].revisions.$post({ param: { id }, json: { description, expectedVersion } }),

    resolves: (id: string, key: string, charged: boolean) =>
      films()[':id'].steps[':key'].resolve.$post({ param: { id, key }, json: { charged } }),

    plays: (hash: string, range: string) =>
      api.client.api.assets[':hash'].$get({ param: { hash } }, { headers: { range } }),

    /** Opens the film's stream; every body it brings is kept in `seen`. */
    async watches(id: string) {
      const response = await films()[':id'].stream.$get({ param: { id } });
      const bodies = filmsIn(response);
      const seen: FilmBody[] = [];

      return {
        seen,
        /** Reads the stream until a body shows what the person waits for. */
        async until(shows: (body: FilmBody) => boolean): Promise<FilmBody> {
          for (;;) {
            const next = await bodies.next();
            if (next.done) throw new Error('the stream ended');

            seen.push(next.value);
            if (shows(next.value)) return next.value;
          }
        },
        close: () => bodies.return(undefined),
      };
    },

    /** Waits on the film's stream until it shows something, then leaves. */
    async sees(id: string, shows: (body: FilmBody) => boolean): Promise<FilmBody> {
      const watching = await person.watches(id);
      const body = await watching.until(shows);
      await watching.close();
      return body;
    },
  };

  return {
    person,
    fal,
    logs,
    /** The API stops, as on a shutdown. */
    closes: () => api.composition.close(),
    /** The API stops, and a new one starts on the same files and resumes. */
    async restarts() {
      await api.composition.close();
      api = build();
      await api.composition.resume();
    },
    /** Another process holds the database's write lock for a while, as a backup or a second API might. */
    locksTheDatabase(ms: number): Promise<void> {
      const other = new DatabaseSync(join(directory, 'events.sqlite'));
      other.exec('BEGIN IMMEDIATE');
      return sleep(ms).then(() => {
        other.exec('COMMIT');
        other.close();
      });
    },
    /** The film list loses its rows, as a database kept from before the list was stored would. */
    forgetsTheFilmList() {
      const other = new DatabaseSync(join(directory, 'events.sqlite'));
      other.exec('DELETE FROM film_summaries');
      other.close();
    },
  };
}

export const described = (body: FilmBody) => body.view.stage === 'described';

/** A part by what it makes: a reference, keyframe or segment by its id, the writer or the film by kind. */
export const partOf = <Part extends { kind: string; of?: string | undefined }>(
  body: { view: { parts: Part[] } },
  of: string,
) => body.view.parts.find((part) => (part.of ?? part.kind) === of);

/** The film is made and its render has ended. */
export const finished = (body: FilmBody) =>
  partOf(body, 'film')?.status === 'made' && body.view.run.kind === 'idle';
