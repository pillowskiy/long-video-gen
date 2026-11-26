import { RefreshCw } from 'lucide-react';

import { remakesOf } from '#features/description/edits.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { PartChip } from '#features/parts/components/PartChip/index.ts';
import { usePrice } from '#features/revisions/hooks/usePrice.ts';
import { paysForChange, priceOfChange } from '#features/revisions/price.ts';
import { formatPaysFor, formatUsd } from '#shared/money.ts';
import { Button } from '#shared/ui/Button/index.ts';

/** Remaking the part on one side of a seam, with the price of a new take of it alone on the button. */
export function RemakeOffer({
  id,
  label,
  onOpen,
}: {
  id: string;
  label: string;
  onOpen: () => void;
}) {
  const { film, description } = useFilmOnShow();
  const price = usePrice(film, remakesOf(description, id).inPlace);
  const quote = price.data?.quote;

  return (
    <Button
      size="sm"
      onClick={onOpen}
      title={quote && formatPaysFor(paysForChange(quote, film.view.quote))}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <RefreshCw />
          Remake <PartChip label={label} status="made" />
        </span>
        <span className="text-muted tabular-nums">
          {quote ? formatUsd(priceOfChange(quote, film.view.quote)) : '…'}
        </span>
      </span>
    </Button>
  );
}
