import type { FilmBody, FilmSummary, NewFilm, Started } from '#shared/api/contract.ts';
import { request } from '#shared/api/http.ts';
import { transport } from '#shared/api/transport.ts';

export const filmKeys = {
  list: ['films'] as const,
  one: (id: string) => ['film', id] as const,
};

export const listFilms = () => request<FilmSummary[]>('/films');

export const getFilm = (id: string) => request<FilmBody>(`/films/${id}`);

export const createFilm = (film: NewFilm) =>
  request<Started>('/films', { method: 'POST', body: film });

/**
 * Follows a film's changes as the API pushes them, and whether the stream is open; the returned
 * function stops following.
 */
export const followFilm = (
  id: string,
  onFilm: (film: FilmBody) => void,
  onLink: (open: boolean) => void,
) =>
  transport().listen(`/api/films/${id}/stream`, 'film', (data) => onFilm(JSON.parse(data)), onLink);
