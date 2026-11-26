import { Navigate, useParams } from 'react-router';

import { useFilm } from '#features/films/hooks/useFilm.ts';
import type { FilmView } from '#shared/api/contract.ts';
import { PageError, PageLoading } from '#shared/ui/PageState/index.ts';

import { DraftingView } from './DraftingView.tsx';

// A film nothing was tried for opens on its storyboard, to be read before anything is paid for.
const untouched = ({ run, parts }: FilmView) =>
  run.kind === 'idle' &&
  parts.every((part) => part.status === 'waiting' || part.status === 'ready');

/** Where a film opens: the writer while it drafts, then its storyboard, then the film itself. */
export function FilmLanding() {
  const { id = '' } = useParams();
  const film = useFilm(id);

  if (film.isPending) return <PageLoading />;
  if (film.isError) return <PageError error={film.error} />;
  if (!film.data.description) return <DraftingView film={film.data} />;

  const screen = untouched(film.data.view) ? 'storyboard' : 'film';
  return <Navigate to={`/films/${id}/${screen}`} replace />;
}
