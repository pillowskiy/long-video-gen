import { Check, LoaderCircle } from 'lucide-react';

import type { Change } from '#features/description/changes.ts';
import type { Quote } from '#shared/api/contract.ts';
import { formatUsd } from '#shared/money.ts';
import { Badge, type Tone } from '#shared/ui/Badge/index.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { cn } from '#shared/ui/cn.ts';

import type { RevisionState } from '../../hooks/useRevision.ts';
import { priceOfChange } from '../../price.ts';
import { QuoteLines } from './QuoteLines.tsx';

const changeTones: Record<Change['what'], Tone> = {
  edited: 'busy',
  added: 'made',
  removed: 'failed',
  take: 'outline',
};

/**
 * The price of a revision before it is applied, then applying it under the person's own words,
 * "New take · $0.86". If the film moved on, the fresh price is shown to confirm again.
 */
export function RevisionQuote({
  revision,
  now,
  action,
  changes = [],
  pinned = false,
}: {
  revision: RevisionState;
  now: Quote;
  action: string;
  changes?: Change[];
  /** Inside a scrolling dialog: the button stays at its bottom edge while the fields scroll. */
  pinned?: boolean;
}) {
  const { priced, pricing, issues, quoteError, fresh, applying, applyError } = revision;
  const quote = fresh ?? priced?.quote;
  const blocked = !priced || pricing || issues.size > 0 || applying;
  const price = quote ? ` · ${formatUsd(priceOfChange(quote, now))}` : '';

  return (
    // Pinned, the parts join the dialog's own column, so the button can stick to its bottom edge.
    <div className={pinned ? 'contents' : 'flex flex-col gap-4'}>
      {changes.length > 0 && (
        <ul aria-label="Your changes" className="flex flex-wrap gap-1.5">
          {changes.map((change) => (
            <li key={`${change.id}-${change.what}`}>
              <Badge tone={changeTones[change.what]}>
                {change.what === 'take' ? change.label : `${change.label} · ${change.what}`}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <QuoteLines quote={quote} now={now} steps={priced?.affects.length} pricing={pricing} />

      {issues.size > 0 && (
        <ul className="flex flex-col gap-1 rounded-field bg-failed-surface p-3 text-caption text-failed">
          {[...issues].map(([path, message]) => (
            <li key={path}>{message}</li>
          ))}
        </ul>
      )}
      {quoteError && <p className="text-caption text-failed">{quoteError}</p>}

      {fresh ? (
        <div role="alert" className="rounded-card bg-held-surface p-4">
          <p className="font-bold text-held">The film moved on</p>
          <p className="mt-1 text-muted">
            Something else changed it while you decided. Priced again on its latest version, it
            leaves {formatUsd(fresh.certain)} to make, plus {formatUsd(fresh.retakes)} for retakes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" disabled={applying} onClick={revision.confirm}>
              <Check />
              {action} at the new price
            </Button>
            <Button variant="ghost" size="sm" onClick={revision.dismiss}>
              Not now
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            'flex flex-col',
            pinned &&
              "sticky -bottom-4 -mx-4 -mb-4 border-t border-border bg-card p-4 lg:-bottom-6 lg:-mx-6 lg:-mb-6 lg:px-6 before:pointer-events-none before:absolute before:inset-x-0 before:-top-8 before:h-8 before:bg-linear-to-t before:from-card before:to-transparent before:content-['']",
          )}
        >
          <Button variant="primary" size="lg" disabled={blocked} onClick={revision.apply}>
            {pricing || applying ? <LoaderCircle className="animate-spin" /> : <Check />}
            {applying ? 'Applying…' : `${action}${price}`}
          </Button>
        </div>
      )}
      {applyError && <p className="text-caption text-failed">{applyError}</p>}
    </div>
  );
}
