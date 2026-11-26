// One SQLite file through node:sqlite: a trade-off for a local prototype; Postgres is the production path.
import { DatabaseSync, type StatementSync } from 'node:sqlite';

export type DatabaseOptions = {
  /** How long a write waits for another connection's lock before it fails, in milliseconds. */
  busyTimeout?: number;
};

/** The one connection the stores share, and the transactions they write in. */
export class Database {
  readonly #db: DatabaseSync;

  constructor(file: string, { busyTimeout = 5_000 }: DatabaseOptions = {}) {
    this.#db = new DatabaseSync(file, { timeout: busyTimeout });
    this.#db.exec('PRAGMA journal_mode = WAL');
    // FULL syncs the WAL on every commit, so a stored event survives a power loss, not only a crash.
    this.#db.exec('PRAGMA synchronous = FULL');
    // On macOS a plain fsync may stay in the drive's cache; F_FULLFSYNC flushes it. Elsewhere a no-op.
    this.#db.exec('PRAGMA fullfsync = ON');
  }

  /**
   * Runs work as one write transaction: all of it commits, or none of it. The work is synchronous,
   * because an await inside would let another film's write land in this transaction on the one connection.
   */
  transaction<T>(work: () => T): T {
    // The write lock is taken before anything is read, so no other writer slips in between.
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.#db.exec('COMMIT');
      return result;
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
  }

  prepare(sql: string): StatementSync {
    return this.#db.prepare(sql);
  }

  close(): void {
    this.#db.close();
  }
}
