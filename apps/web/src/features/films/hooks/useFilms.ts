import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createFilm, filmKeys, listFilms } from '../api/films.ts';

export const useFilms = () => useQuery({ queryKey: filmKeys.list, queryFn: listFilms });

/** The title the list gives a film; the film's own body has none. */
export function useFilmTitle(id: string): string | undefined {
  const { data } = useFilms();
  return data?.find((film) => film.id === id)?.title;
}

/** Starts a film: the API answers with its id at once and the writer drafts it in the background. */
export function useCreateFilm() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createFilm,
    onSuccess: () => client.invalidateQueries({ queryKey: filmKeys.list }),
  });
}
