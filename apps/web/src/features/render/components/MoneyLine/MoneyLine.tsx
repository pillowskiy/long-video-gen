import { Square } from 'lucide-react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { formatPaysFor, formatUsd } from '#shared/money.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { Meter } from '#shared/ui/Meter/index.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

import { spendingOf } from '../../budget.ts';
import { useStopRender } from '../../hooks/useRender.ts';

/** "the part already sent" or "the 3 parts already sent". */
const sentParts = (count: number) =>
  count === 1 ? 'the part already sent' : `the ${count} parts already sent`;

/**
 * The money around the film in one quiet line: spent, left to make, and what is reserved. While a
 * render runs it opens into its budget, a meter and Stop. Stop asks nothing: it sends nothing new
 * at once, and the parts already sent finish and are paid, their money reserved until the next
 * render collects them.
 */
export function MoneyLine() {
  const { film } = useFilmOnShow();
  const { view } = film;
  const toast = useToast();
  const stop = useStopRender(film.id);
  const spending = spendingOf(view);
  const sent = view.parts.filter(
    (part) => part.status === 'sending' || part.status === 'submitted',
  ).length;
  const held = `${formatUsd(spending.reserved)} stays reserved for ${sentParts(sent)} until the next render collects ${sent === 1 ? 'it' : 'them'}`;

  if (view.run.kind !== 'running' || spending.budget === undefined) {
    const stopped = view.run.kind === 'halted' && view.run.reason === 'stopped';
    return (
      <p className="text-caption text-muted tabular-nums">
        {stopped && 'Stopped · '}Spent {formatUsd(view.spent)} · Left to make{' '}
        {formatUsd(view.quote.certain)}
        {view.quote.certain > 0 && ` (${formatPaysFor(view.quote.paysFor)})`}
        {spending.reserved > 0 &&
          (stopped ? ` · ${held}` : ` · ${formatUsd(spending.reserved)} reserved`)}
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 rounded-card bg-surface p-3 sm:max-w-md">
      <div className="flex items-center justify-between gap-3">
        <p className="text-caption tabular-nums">
          <span className="font-semibold">{formatUsd(spending.spent)}</span>
          <span className="text-muted"> spent of {formatUsd(spending.budget)}</span>
          <span className="text-muted"> · {formatUsd(spending.reserved)} reserved</span>
        </p>
        <Button
          size="sm"
          variant="danger"
          disabled={stop.isPending}
          onClick={() =>
            stop.mutate(undefined, {
              onSuccess: () =>
                toast({
                  title: 'Stopped',
                  description: sent > 0 ? `Nothing new is sent; ${held}.` : 'Nothing new is sent.',
                }),
              onError: (error) =>
                toast({ title: 'Stop failed', description: error.message, tone: 'failed' }),
            })
          }
        >
          <Square />
          Stop
        </Button>
      </div>
      <Meter
        label="Spent and reserved against the budget"
        max={spending.budget}
        parts={[
          { label: 'Spent', value: spending.spent, className: 'bg-made' },
          { label: 'Reserved', value: spending.reserved, className: 'bg-busy/70' },
        ]}
      />
      <p className="text-caption text-muted">
        Stop sends nothing new.
        {sent > 0 &&
          ` ${sentParts(sent).replace(/^t/, 'T')} ${sent === 1 ? 'finishes and is' : 'finish and are'} paid; ${formatUsd(spending.reserved)} stays reserved until the next render collects ${sent === 1 ? 'it' : 'them'}.`}
      </p>
    </div>
  );
}
