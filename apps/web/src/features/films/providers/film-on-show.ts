import { createContext, useContext } from 'react';

import type { Description } from '#shared/api/contract.ts';
import type { FilmBody } from '#shared/api/contract.ts';

/** The described film a page shows, kept current by the stream, for every part of the page. */
export type FilmOnShow = { film: FilmBody; description: Description };

export const FilmOnShowContext = createContext<FilmOnShow | null>(null);

export function useFilmOnShow(): FilmOnShow {
  const shown = useContext(FilmOnShowContext);
  if (!shown) throw new Error('useFilmOnShow is used outside a FilmOnShowProvider');

  return shown;
}
