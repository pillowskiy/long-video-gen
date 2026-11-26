import type { FilmSummary } from '../films/summary.ts';

/** The film list as a projection of the histories: derived, kept beside them, rebuilt from them. */
export interface FilmSummaries {
  /** Every film as a list shows it, the most recently changed first. */
  list(): Promise<FilmSummary[]>;
  /** Keeps a summary rebuilt from its film's history; one never replaces a newer one. */
  save(summary: FilmSummary): Promise<void>;
}
