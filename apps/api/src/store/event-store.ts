import type { FilmEvent } from '@long-video/studio';

import type { Summary } from '../films/summary.ts';

/** A film's stream of events as the store keeps it: how far it goes and when it last grew. */
export type StreamHead = { film: string; version: number; updated: string };

/**
 * Where each film's history is kept: one stream of events per film, appended with the version the
 * writer last read, so a film's stream has one writer at a time.
 */
export interface EventStore {
  /**
   * Appends events after `expected` and, in the same commit, keeps the summary of the film they
   * make: both or neither. Another write in between is a conflict. Gives the new version.
   */
  append(film: string, expected: number, events: FilmEvent[], summary: Summary): Promise<number>;
  /** The film's events in order; none for a film never started. */
  load(film: string): Promise<FilmEvent[]>;
  /** Every film's stream, as far as it goes. */
  heads(): Promise<StreamHead[]>;
}

/** Someone else wrote to the film after the version this writer read. */
export class VersionConflict extends Error {
  constructor(film: string, expected: number, found: number) {
    super(`film ${film} is at version ${found}, not ${expected}`);
    this.name = 'VersionConflict';
  }
}
