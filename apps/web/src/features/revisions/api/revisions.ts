import type { FilmBody } from '#shared/api/contract.ts';
import type { Description, Quote, StepKey } from '#shared/api/contract.ts';
import { ApiError, request } from '#shared/api/http.ts';

/** A revision's price before it is applied: the steps whose keys are new, and the quote after it. */
export type Priced = { affects: StepKey[]; quote: Quote };

export const quoteKeys = {
  one: (id: string, version: number, description: Description | undefined) =>
    ['quote', id, version, description] as const,
};

export const quoteRevision = (id: string, description: Description) =>
  request<Priced>(`/films/${id}/quote`, { method: 'POST', body: { description } });

export const applyRevision = (id: string, description: Description, expectedVersion: number) =>
  request<FilmBody>(`/films/${id}/revisions`, {
    method: 'POST',
    body: { description, expectedVersion },
  });

/** The fresh quote of a revision refused because the film moved on since it was priced. */
export const staleQuoteOf = (error: unknown): Quote | undefined =>
  error instanceof ApiError && error.status === 409 ? error.body.quote : undefined;
