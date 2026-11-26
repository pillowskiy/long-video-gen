import { formatUsd } from '#shared/money.ts';
import { buttonClass } from '#shared/ui/Button/index.ts';

import { useDraft } from '../../providers/draft.ts';

/** On a phone, the draft's changes and their price stay in reach at the bottom while editing. */
export function ReviewBar() {
  const { dirty, changes, revision } = useDraft();
  if (!dirty) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-border bg-card/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {changes.length} {changes.length === 1 ? 'change' : 'changes'}
        </p>
        <p className="truncate text-caption text-muted">
          {revision.priced
            ? `Certain ${formatUsd(revision.priced.quote.certain)} after it`
            : 'Pricing…'}
        </p>
      </div>
      <a href="#revision" className={buttonClass({ variant: 'primary' })}>
        Review
      </a>
    </div>
  );
}
