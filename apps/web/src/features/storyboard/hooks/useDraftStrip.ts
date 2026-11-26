import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { stripOf } from '#features/parts/strip.ts';

import { useDraft } from '../providers/draft.ts';

/** The draft read as the screens show it, each part with what the film has made of it so far. */
export function useDraftStrip() {
  const { film } = useFilmOnShow();
  const { draft } = useDraft();
  const strip = stripOf(film.view.parts, draft);
  const cast = strip.references.map((tile) => ({
    id: tile.id,
    name: tile.label,
    image: tile.poster,
  }));

  return { ...strip, cast };
}
