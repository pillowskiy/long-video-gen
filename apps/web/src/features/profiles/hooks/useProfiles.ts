import { useQuery } from '@tanstack/react-query';

import { listProfiles, profileKeys } from '../api/profiles.ts';

/** The profiles the API composes; they change only when it restarts. */
export const useProfiles = () =>
  useQuery({ queryKey: profileKeys.list, queryFn: listProfiles, staleTime: Infinity });
