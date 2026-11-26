import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { useRevision } from '#features/revisions/hooks/useRevision.ts';
import type { Description } from '#shared/api/contract.ts';
import { formatUsd } from '#shared/money.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

import { useSelectedPart } from './useSelectedPart.ts';

/**
 * A change to one part of the film on show, priced as it is written, applied on the person's word.
 * Once applied, the selection closes, so the film's next step, making it again, is what shows.
 */
export function useApplyChange(draft: Description | undefined, title: string, onDone: () => void) {
  const { film } = useFilmOnShow();
  const toast = useToast();
  const { select } = useSelectedPart();

  return useRevision(film, draft, (applied) => {
    toast({
      title: `${title}: applied`,
      description: `${formatUsd(applied.view.quote.certain)} left to make; make the film to see it.`,
    });
    onDone();
    select(undefined);
  });
}
