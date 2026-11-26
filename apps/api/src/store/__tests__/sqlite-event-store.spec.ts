import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { FilmEvent } from '@long-video/studio';
import { describe, expect, test } from 'vitest';

import type { Summary } from '../../films/summary.ts';
import { Database } from '../database.ts';
import { SqliteEventStore } from '../sqlite-event-store.ts';
import { SqliteFilmSummaries } from '../sqlite-film-summaries.ts';

const started: FilmEvent = {
  type: 'film-started',
  data: {
    idea: { text: 'a fox crosses a frozen river at dawn', seconds: 2, aspect: '16:9' },
    profile: 'test',
    budget: 1_000_000,
  },
};
const stopped: FilmEvent = { type: 'render-halted', data: { reason: 'stopped', needs: 0 } };

const summaryAt = (version: number): Summary => ({
  id: 'fox',
  title: 'a fox crosses a frozen river at dawn',
  stage: 'drafting',
  run: { kind: 'idle' },
  spent: 0,
  version,
});

describe('the event store', () => {
  test('a failure while keeping the summary stores none of the events', async () => {
    const database = new Database(join(mkdtempSync(join(tmpdir(), 'long-video-store-')), 'db'));
    const summaries = new SqliteFilmSummaries(database);
    const store = new SqliteEventStore(database, summaries);
    await store.append('fox', 0, [started], summaryAt(1));
    // The database itself refuses the summary, as a full disk or a broken row would.
    database
      .prepare(
        `CREATE TRIGGER full BEFORE UPDATE ON film_summaries
         BEGIN SELECT RAISE(ABORT, 'the disk is full'); END`,
      )
      .run();

    const appending = store.append('fox', 1, [stopped], summaryAt(2));

    await expect(appending).rejects.toThrow('the disk is full');
    expect(await store.load('fox')).toEqual([started]);
    const kept = await summaries.list();
    expect(kept.map((summary) => summary.version)).toEqual([1]);
    database.close();
  });
});
