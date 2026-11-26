import type { Quote } from '#shared/api/contract.ts';
import { formatPaysFor, formatUsd } from '#shared/money.ts';
import { cn } from '#shared/ui/cn.ts';

function Line({
  label,
  hint,
  detail,
  value,
}: {
  label: string;
  hint?: string;
  detail?: string | undefined;
  value: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-caption text-subtle">{hint}</span>}
        {detail && <span className="block text-caption text-subtle tabular-nums">{detail}</span>}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function difference(after: Quote, now: Quote): string {
  const more = after.certain - now.certain;
  if (more === 0) return 'the same as now';
  return more > 0 ? `${formatUsd(more)} more than now` : `${formatUsd(-more)} less than now`;
}

/** What is left to make after a revision, against now; the retake allowance; the steps it makes. */
export function QuoteLines({
  quote,
  now,
  steps,
  pricing,
}: {
  quote: Quote | undefined;
  now: Quote;
  steps: number | undefined;
  pricing: boolean;
}) {
  return (
    <dl className={cn('flex flex-col gap-2.5 transition-opacity', pricing && 'opacity-60')}>
      <Line
        label="Certain price"
        hint={quote ? `What is left to make, ${difference(quote, now)}` : 'Pricing the change…'}
        detail={quote && formatPaysFor(quote.paysFor)}
        value={quote ? formatUsd(quote.certain) : '—'}
      />
      <Line
        label="Retake allowance"
        hint="An assumption: about one retake in three parts"
        value={quote ? formatUsd(quote.retakes) : '—'}
      />
      <Line label="Steps made again" value={steps === undefined ? '—' : String(steps)} />
    </dl>
  );
}
