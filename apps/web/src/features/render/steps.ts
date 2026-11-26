import type { FilmView, Micros, Price } from '#shared/api/contract.ts';

/**
 * The two steps of making a film: first the look, the references and the opening frame that
 * every part continues from; then the film. Each with what it still costs.
 */
export type Steps = {
  lookDrawn: boolean;
  /** Unknown until the API sends the look's own price; the film's price then includes it. */
  lookPrice: Micros | undefined;
  lookSpent: Micros | undefined;
  filmMade: boolean;
  filmPrice: Micros;
  /** What the film's price pays for; with the look priced apart, its pictures are not in it. */
  filmPaysFor: Price;
};

export function stepsOf({ parts, quote, look }: FilmView): Steps {
  const drawn = parts.filter((part) => part.kind === 'reference' || part.kind === 'keyframe');
  const lookDrawn = drawn.length > 0 && drawn.every((part) => part.status === 'made');

  return {
    lookDrawn,
    lookPrice: look?.certain,
    lookSpent: look?.spent,
    filmMade: parts.some((part) => part.kind === 'film' && part.status === 'made'),
    filmPrice: look ? Math.max(0, quote.certain - look.certain) : quote.certain,
    filmPaysFor: look ? { ...quote.paysFor, pictures: 0 } : quote.paysFor,
  };
}
