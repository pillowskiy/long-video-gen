import { useState } from 'react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import type { Until } from '#shared/api/contract.ts';
import { parseUsd, toDollarsText } from '#shared/money.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

import { suggestBudget } from '../budget.ts';
import { stepsOf } from '../steps.ts';
import { useStartRender } from './useRender.ts';

/**
 * The next step of making the film on show and the budget the person approves for it. The look
 * comes first unless the person skips it; a budget typed for one step is not carried to the next.
 */
export function useRenderSteps(onStarted?: () => void) {
  const { film } = useFilmOnShow();
  const { view } = film;
  const toast = useToast();
  const start = useStartRender(film.id);

  const [skipped, setSkipped] = useState(false);
  const [typed, setTyped] = useState<Partial<Record<Until, string>>>({});
  const steps = stepsOf(view, skipped);

  const next: Until = steps.lookDrawn || skipped ? 'film' : 'keyframes';
  const suggested =
    next === 'keyframes'
      ? suggestBudget(steps.lookPrice, 0)
      : suggestBudget(steps.filmPrice, view.quote.retakes);
  const text = typed[next] ?? toDollarsText(suggested);
  const budget = parseUsd(text);

  const render = (until: Until) => {
    if (!budget) return;

    start.mutate(
      { budget, until },
      {
        onSuccess: () => onStarted?.(),
        onError: (error) =>
          toast({ title: 'The render did not start', description: error.message, tone: 'failed' }),
      },
    );
  };

  return {
    steps,
    next,
    skip: () => setSkipped(true),
    budgetText: text,
    budget,
    setBudget: (value: string) => setTyped({ ...typed, [next]: value }),
    running: view.run.kind === 'running',
    starting: start.isPending,
    render,
  };
}
