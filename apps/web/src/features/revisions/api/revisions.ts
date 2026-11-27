import type {
  Description,
  FilmBody,
  Priced,
  Quote,
  QuoteBody,
  RevisionBody,
} from '#shared/api/contract.ts';
import { ApiError, request } from '#shared/api/http.ts';

export const quoteKeys = {
  one: (id: string, version: number, description: Description | undefined) =>
    ['quote', id, version, description] as const,
};

export const quoteRevision = (id: string, description: Description) => {
  const body: QuoteBody = { description };
  return request<Priced>(`/films/${id}/quote`, { method: 'POST', body });
};

export const applyRevision = (id: string, description: Description, expectedVersion: number) => {
  const body: RevisionBody = { description, expectedVersion };
  return request<FilmBody>(`/films/${id}/revisions`, { method: 'POST', body });
};

/** The fresh quote of a revision refused because the film moved on since it was priced. */
export const staleQuoteOf = (error: unknown): Quote | undefined =>
  error instanceof ApiError && error.status === 409 ? error.body.quote : undefined;
