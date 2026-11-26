import { keepPreviousData, skipToken, useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useReloadFilm } from '#features/films/hooks/useFilm.ts';
import { useSettleFilm } from '#features/films/hooks/useSettleFilm.ts';
import type { FilmBody } from '#shared/api/contract.ts';
import type { Description, Quote } from '#shared/api/contract.ts';
import { ApiError, issuesByPath } from '#shared/api/http.ts';
import { useDebounced } from '#shared/hooks/useDebounced.ts';

import { applyRevision, quoteKeys, quoteRevision, staleQuoteOf } from '../api/revisions.ts';

const SETTLE_MS = 400;

/**
 * A revision on its way: the draft priced by the API once the person pauses, then applied naming
 * the description's version it was priced on. If the description changed meanwhile, the API refuses
 * it with a fresh quote, and the person confirms again against the latest version.
 */
export function useRevision(
  film: FilmBody,
  draft: Description | undefined,
  onApplied?: (film: FilmBody) => void,
) {
  const settle = useSettleFilm();
  const reload = useReloadFilm(film.id);
  const settled = useDebounced(draft, SETTLE_MS);
  const { version } = film.view;

  const priced = useQuery({
    queryKey: quoteKeys.one(film.id, version, settled),
    queryFn: settled ? () => quoteRevision(film.id, settled) : skipToken,
    placeholderData: keepPreviousData,
  });

  const [fresh, setFresh] = useState<Quote>();
  const apply = useMutation({
    mutationFn: ({
      description,
      expectedVersion,
    }: {
      description: Description;
      expectedVersion: number;
    }) => applyRevision(film.id, description, expectedVersion),
    onSuccess: (applied) => {
      settle(applied);
      setFresh(undefined);
      onApplied?.(applied);
    },
    onError: (error) => setFresh(staleQuoteOf(error)),
  });
  const submit = (expectedVersion: number) => {
    if (draft) apply.mutate({ description: draft, expectedVersion });
  };

  const confirm = async () => {
    const latest = await reload();
    submit(latest.view.revision);
  };

  const invalid = priced.error instanceof ApiError && priced.error.status === 422;
  return {
    priced: priced.data,
    pricing: priced.isFetching || draft !== settled,
    issues: issuesByPath(priced.error),
    quoteError: priced.error && !invalid ? priced.error.message : undefined,
    apply: () => submit(film.view.revision),
    applying: apply.isPending,
    applyError: apply.error && !fresh ? apply.error.message : undefined,
    fresh,
    confirm,
    dismiss: () => setFresh(undefined),
  };
}

export type RevisionState = ReturnType<typeof useRevision>;
