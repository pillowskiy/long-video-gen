import type { FilmView, Micros, Price } from '#shared/api/contract.ts';

/**
 * The two steps of making a film: first the look, the references and the opening frame that
 * every part continues from; then the film. Each with what it still costs.
 */
export type Steps = {
  lookDrawn: boolean;
  lookPrice: Micros;
  lookSpent: Micros;
  filmMade: boolean;
  /** What the film still costs beyond the look, or with it when the look is skipped. */
  filmPrice: Micros;
  filmPaysFor: Price;
};

export function stepsOf({ parts, quote, look }: FilmView, skipped = false): Steps {
  const drawn = parts.filter((part) => part.kind === 'reference' || part.kind === 'keyframe');
  const lookDrawn = drawn.length > 0 && drawn.every((part) => part.status === 'made');
  // Drawn first, the look is priced apart, so its pictures are not in the film's price.
  const apart = !skipped;

  return {
    lookDrawn,
    lookPrice: look.certain,
    lookSpent: look.spent,
    filmMade: parts.some((part) => part.kind === 'film' && part.status === 'made'),
    filmPrice: apart ? Math.max(0, quote.certain - look.certain) : quote.certain,
    filmPaysFor: apart ? { ...quote.paysFor, pictures: 0 } : quote.paysFor,
  };
}
