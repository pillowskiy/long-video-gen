import type { FilmBody, ResolveBody, StepKey } from '#shared/api/contract.ts';
import { request } from '#shared/api/http.ts';

/** The person's answer about a request whose outcome is unknown: whether the provider charged it. */
export const resolveStep = (id: string, key: StepKey, charged: boolean) => {
  const body: ResolveBody = { charged };
  return request<FilmBody>(`/films/${id}/steps/${key}/resolve`, { method: 'POST', body });
};
