import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { joinedOf } from '#shared/api/contract.ts';

import { stripOf } from '../strip.ts';

/** The film on show read as its parts in order, its cast, and the joined film once it is made. */
export function useFilmStrip() {
  const { film, description } = useFilmOnShow();
  const strip = stripOf(film.view.parts, description);
  const joined = joinedOf(film.view.parts);

  return { ...strip, joined };
}
