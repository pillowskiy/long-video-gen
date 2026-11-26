import { useMutation } from '@tanstack/react-query';

import { useSettleFilm } from '#features/films/hooks/useSettleFilm.ts';
import type { StepKey } from '#shared/api/contract.ts';

import { resolveStep } from '../api/steps.ts';

export function useResolve(id: string) {
  const settle = useSettleFilm();

  return useMutation({
    mutationFn: ({ key, charged }: { key: StepKey; charged: boolean }) =>
      resolveStep(id, key, charged),
    onSuccess: settle,
  });
}
