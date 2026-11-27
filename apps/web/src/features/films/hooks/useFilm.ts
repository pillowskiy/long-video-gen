import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { filmKeys, followFilm, getFilm } from '../api/films.ts';
import { setLinked } from '../link.ts';
import { useSettleFilm } from './useSettleFilm.ts';

/**
 * A film as it is now: loaded once, then kept current by the API's stream while it is shown; the
 * stream says when it drops and opens again.
 */
export function useFilm(id: string) {
  const settle = useSettleFilm();

  useEffect(() => {
    const stop = followFilm(id, settle, (open) => setLinked(id, open));
    return () => {
      stop();
      setLinked(id, true);
    };
  }, [id, settle]);

  return useQuery({ queryKey: filmKeys.one(id), queryFn: () => getFilm(id) });
}

/** Loads the film again now, for a command that must carry its latest version. */
export function useReloadFilm(id: string) {
  const client = useQueryClient();

  return useCallback(
    () =>
      client.fetchQuery({ queryKey: filmKeys.one(id), queryFn: () => getFilm(id), staleTime: 0 }),
    [client, id],
  );
}
