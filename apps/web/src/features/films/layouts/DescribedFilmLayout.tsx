import type { ReactNode } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';

import { PageError, PageLoading } from '#shared/ui/PageState/index.ts';

import { FilmHeader } from '../components/FilmHeader/index.ts';
import { useFilm } from '../hooks/useFilm.ts';
import { FilmOnShowProvider } from '../providers/FilmOnShowProvider.tsx';

/**
 * The frame of a film's storyboard and film pages: the page beneath runs only once the film is
 * loaded and described, and reads it from the provider; a film still drafting goes to its landing.
 */
export function DescribedFilmLayout({ money }: { money?: ReactNode }) {
  const { id = '' } = useParams();
  const film = useFilm(id);

  if (film.isPending) return <PageLoading />;
  if (film.isError) return <PageError error={film.error} />;

  const { description } = film.data;
  if (!description) return <Navigate to={`/films/${id}`} replace />;

  return (
    <FilmOnShowProvider key={id} film={film.data} description={description}>
      <FilmHeader film={film.data} money={money} />
      <Outlet />
    </FilmOnShowProvider>
  );
}
