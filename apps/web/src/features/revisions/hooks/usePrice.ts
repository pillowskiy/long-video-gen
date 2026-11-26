import { useQuery } from '@tanstack/react-query';

import type { FilmBody } from '#shared/api/contract.ts';
import type { Description } from '#shared/api/contract.ts';

import { quoteKeys, quoteRevision } from '../api/revisions.ts';

/** The price of a change offered before the person opens it; the same quote the revision uses. */
export const usePrice = (film: FilmBody, draft: Description) =>
  useQuery({
    queryKey: quoteKeys.one(film.id, film.view.version, draft),
    queryFn: () => quoteRevision(film.id, draft),
  });
