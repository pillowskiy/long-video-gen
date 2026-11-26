import { useMutation } from '@tanstack/react-query';

import type { Micros, Until } from '#shared/api/contract.ts';

import { redraft, startRender, stopRender } from '../api/render.ts';

export const useStartRender = (id: string) =>
  useMutation({
    mutationFn: (body: { budget: Micros; until: Until }) => startRender(id, body),
  });

export const useStopRender = (id: string) => useMutation({ mutationFn: () => stopRender(id) });

export const useRedraft = (id: string) =>
  useMutation({ mutationFn: (budget: Micros) => redraft(id, { budget }) });
