import { describe, expect, test } from 'vitest';

import type { Quote } from '#shared/api/contract.ts';

import { paysForChange, priceOfChange } from '../price.ts';

const quote = (paysFor: Quote['paysFor']): Quote => ({
  certain: Object.values(paysFor).reduce((sum, each) => sum + each, 0),
  retakes: 0,
  steps: [],
  paysFor,
});

describe('what a change itself costs', () => {
  test('the price after it beyond the price now, purpose by purpose', () => {
    const now = quote({ video: 400_000, motion: 100_000 });
    const after = quote({ video: 1_360_000, motion: 730_000, pictures: 50_000 });

    expect(priceOfChange(after, now)).toBe(1_640_000);
    expect(paysForChange(after, now)).toEqual({
      video: 960_000,
      motion: 630_000,
      pictures: 50_000,
    });
    expect(paysForChange(now, after)).toEqual({});
  });
});
