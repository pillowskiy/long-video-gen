import type { StatementSync } from 'node:sqlite';

import type { FilmSummary } from '../films/summary.ts';
import type { Database } from './database.ts';
import type { FilmSummaries } from './film-summaries.ts';

// The summary is kept whole as JSON: SQL needs only the film, its version and when it changed.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS film_summaries (
    film TEXT PRIMARY KEY,
    version INTEGER NOT NULL,
    updated TEXT NOT NULL,
    summary TEXT NOT NULL
  )
`;

export class SqliteFilmSummaries implements FilmSummaries {
  readonly #put: StatementSync;
  readonly #list: StatementSync;

  constructor(database: Database) {
    database.prepare(SCHEMA).run();
    this.#put = database.prepare(
      `INSERT INTO film_summaries (film, version, updated, summary) VALUES (?, ?, ?, ?)
       ON CONFLICT (film) DO UPDATE SET
         version = excluded.version, updated = excluded.updated, summary = excluded.summary
       WHERE excluded.version >= film_summaries.version`,
    );
    this.#list = database.prepare(
      'SELECT summary, updated FROM film_summaries ORDER BY updated DESC, film',
    );
  }

  async list(): Promise<FilmSummary[]> {
    // Only this store writes these rows, so they read back as summaries.
    return this.#list.all().map((row): FilmSummary => ({
      ...JSON.parse(String(row.summary)),
      updated: String(row.updated),
    }));
  }

  async save(summary: FilmSummary): Promise<void> {
    this.put(summary);
  }

  /** Keeps a summary at once, inside whatever transaction the caller has open. */
  put(summary: FilmSummary): void {
    const { updated, ...computed } = summary;
    this.#put.run(summary.id, summary.version, updated, JSON.stringify(computed));
  }
}
