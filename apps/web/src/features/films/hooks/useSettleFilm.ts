import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { FilmBody, FilmSummary } from '#shared/api/contract.ts';

import { filmKeys } from '../api/films.ts';

/**
 * Settles what the person sees with a film the API answered or pushed. The stream and a command's
 * answer arrive in either order, so an older version never replaces a newer one.
 */
export function useSettleFilm() {
  const client = useQueryClient();

  return useCallback(
    (film: FilmBody) => {
      client.setQueryData<FilmBody>(filmKeys.one(film.id), (current) => {
        const older = current !== undefined && current.view.version > film.view.version;
        return older ? current : film;
      });

      const { stage, run, spent, version } = film.view;
      client.setQueryData<FilmSummary[]>(filmKeys.list, (list) =>
        list?.map((summary) =>
          summary.id === film.id && summary.version <= version
            ? { ...summary, stage, run, spent, version }
            : summary,
        ),
      );
    },
    [client],
  );
}
