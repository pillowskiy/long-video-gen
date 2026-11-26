import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { usePrice } from '#features/revisions/hooks/usePrice.ts';
import { paysForChange, priceOfChange } from '#features/revisions/price.ts';
import type { Description } from '#shared/api/contract.ts';
import { formatPaysFor, formatUsd } from '#shared/money.ts';
import { cn } from '#shared/ui/cn.ts';

export type Scope = 'in-place' | 'with-tail';

function Option({
  draft,
  chosen,
  title,
  note,
  onChoose,
}: {
  draft: Description;
  chosen: boolean;
  title: string;
  note: string;
  onChoose: () => void;
}) {
  const { film } = useFilmOnShow();
  const price = usePrice(film, draft);
  const now = film.view.quote;
  const quote = price.data?.quote;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      onClick={onChoose}
      className={cn(
        'flex flex-col gap-1 rounded-control border p-3 text-left transition-colors',
        chosen ? 'border-foreground/60 bg-surface' : 'border-border-strong hover:bg-surface',
      )}
    >
      <span className="flex items-baseline justify-between gap-3 font-semibold">
        {title}
        <span className="tabular-nums">{quote ? formatUsd(priceOfChange(quote, now)) : '…'}</span>
      </span>
      <span className="text-caption text-muted">{note}</span>
      {quote && (
        <span className="text-caption text-subtle tabular-nums">
          {formatPaysFor(paysForChange(quote, now))}
        </span>
      )}
    </button>
  );
}

/**
 * How far a new take of a segment reaches, both priced: the part alone, ending on the frame the next
 * part opens on so every part after it is kept, or the part and every part after it.
 */
export function RemakeScope({
  label,
  next,
  remakes,
  scope,
  onScope,
}: {
  label: string;
  next: string;
  remakes: { inPlace: Description; withTail: Description };
  scope: Scope;
  onScope: (scope: Scope) => void;
}) {
  return (
    <div role="radiogroup" aria-label="What the new take reaches" className="grid gap-2">
      <Option
        draft={remakes.inPlace}
        chosen={scope === 'in-place'}
        title={`Only ${label}`}
        note={`The parts after it are kept. ${label} ends on the frame ${next} opens on, so that seam is pinned to a frame and judged again.`}
        onChoose={() => onScope('in-place')}
      />
      <Option
        draft={remakes.withTail}
        chosen={scope === 'with-tail'}
        title={`${label} and what follows`}
        note="Every part after it is made again, continuing the new take."
        onChoose={() => onScope('with-tail')}
      />
    </div>
  );
}
