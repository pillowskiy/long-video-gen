import type { Price, Quote } from '#shared/api/contract.ts';
import { PURPOSES } from '#shared/money.ts';

/** What a change itself costs: the price left after it beyond the price left now. */
export const priceOfChange = (after: Quote, now: Quote) => Math.max(0, after.certain - now.certain);

/** What a change's own price pays for: each purpose's price after it beyond the price now. */
export function paysForChange(after: Quote, now: Quote): Price {
  return Object.fromEntries(
    PURPOSES.flatMap((purpose) => {
      const more = (after.paysFor[purpose] ?? 0) - (now.paysFor[purpose] ?? 0);
      return more > 0 ? [[purpose, more]] : [];
    }),
  );
}
