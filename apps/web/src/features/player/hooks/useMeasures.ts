import { skipToken, useQuery } from '@tanstack/react-query';

import { getMeasures, measureKeys } from '../api/measures.ts';

/** A film's measures, loaded once they are asked for; a file kept by its hash never changes. */
export const useMeasures = (hash: string | undefined) =>
  useQuery({
    queryKey: measureKeys.one(hash ?? ''),
    queryFn: hash ? () => getMeasures(hash) : skipToken,
    staleTime: Infinity,
  });
