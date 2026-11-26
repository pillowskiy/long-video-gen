import type { Micros, Until } from '#shared/api/contract.ts';
import { request } from '#shared/api/http.ts';

// Each command is accepted at once; what it does then arrives on the film's stream.

export const startRender = (id: string, body: { budget: Micros; until: Until }) =>
  request<void>(`/films/${id}/renders`, { method: 'POST', body });

export const stopRender = (id: string) => request<void>(`/films/${id}/stop`, { method: 'POST' });

export const redraft = (id: string, body: { budget: Micros }) =>
  request<void>(`/films/${id}/redraft`, { method: 'POST', body });
