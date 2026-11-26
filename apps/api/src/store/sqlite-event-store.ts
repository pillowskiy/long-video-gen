import type { StatementSync } from 'node:sqlite';

import type { FilmEvent } from '@long-video/studio';

import type { Summary } from '../films/summary.ts';
import type { Database } from './database.ts';
import { type EventStore, type StreamHead, VersionConflict } from './event-store.ts';
import type { SqliteFilmSummaries } from './sqlite-film-summaries.ts';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS events (
    film TEXT NOT NULL,
    version INTEGER NOT NULL,
    type TEXT NOT NULL,
    data TEXT NOT NULL,
    at TEXT NOT NULL,
    PRIMARY KEY (film, version)
  )
`;

/** Events as `{ type, data }` rows, appended in the same transaction as their film's summary. */
export class SqliteEventStore implements EventStore {
  readonly #database: Database;
  readonly #summaries: SqliteFilmSummaries;
  readonly #version: StatementSync;
  readonly #insert: StatementSync;
  readonly #load: StatementSync;
  readonly #heads: StatementSync;

  constructor(database: Database, summaries: SqliteFilmSummaries) {
    this.#database = database;
    this.#summaries = summaries;
    database.prepare(SCHEMA).run();
    this.#version = database.prepare(
      'SELECT COALESCE(MAX(version), 0) AS version FROM events WHERE film = ?',
    );
    this.#insert = database.prepare(
      'INSERT INTO events (film, version, type, data, at) VALUES (?, ?, ?, ?, ?)',
    );
    this.#load = database.prepare(
      `SELECT json_object('type', type, 'data', json(data)) AS event
       FROM events WHERE film = ? ORDER BY version`,
    );
    this.#heads = database.prepare(
      'SELECT film, MAX(version) AS version, MAX(at) AS updated FROM events GROUP BY film',
    );
  }

  async append(
    film: string,
    expected: number,
    events: FilmEvent[],
    summary: Summary,
  ): Promise<number> {
    return this.#database.transaction(() => {
      const found = Number(this.#version.get(film)?.version);
      const isCurrent = found === expected;
      if (!isCurrent) throw new VersionConflict(film, expected, found);

      const at = new Date().toISOString();
      for (const [index, event] of events.entries()) {
        this.#insert.run(film, expected + index + 1, event.type, JSON.stringify(event.data), at);
      }
      this.#summaries.put({ ...summary, updated: at });
      return expected + events.length;
    });
  }

  async load(film: string): Promise<FilmEvent[]> {
    // Only this store writes these rows, so they read back as events; an upcaster would go here.
    return this.#load.all(film).map((row): FilmEvent => JSON.parse(String(row.event)));
  }

  async heads(): Promise<StreamHead[]> {
    return this.#heads.all().map((row) => ({
      film: String(row.film),
      version: Number(row.version),
      updated: String(row.updated),
    }));
  }
}
