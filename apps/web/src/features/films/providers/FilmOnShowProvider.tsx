import { type ReactNode, useMemo } from 'react';

import type { Description } from '#shared/api/contract.ts';
import type { FilmBody } from '#shared/api/contract.ts';

import { FilmOnShowContext } from './film-on-show.ts';

/** Gives a page's parts the film it shows, so none of them is handed the film by its parent. */
export function FilmOnShowProvider({
  film,
  description,
  children,
}: {
  film: FilmBody;
  description: Description;
  children: ReactNode;
}) {
  const shown = useMemo(() => ({ film, description }), [film, description]);

  return <FilmOnShowContext value={shown}>{children}</FilmOnShowContext>;
}
