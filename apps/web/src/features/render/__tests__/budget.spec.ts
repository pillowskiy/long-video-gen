import { describe, expect, test } from 'vitest';

import type { FilmView, Run } from '#shared/api/contract.ts';

import { spendingOf, suggestBudget } from '../budget.ts';

const viewWith = (run: Run): FilmView => ({
  version: 9,
  revision: 2,
  stage: 'described',
  run,
  spent: 3_000_000,
  reserved: 800_000,
  quote: { certain: 0, retakes: 0, steps: [], paysFor: {} },
  look: { certain: 0, spent: 0 },
  parts: [],
});

describe('the money around a film', () => {
  test('a running render counts what it spent since it started against its budget', () => {
    const running = viewWith({
      kind: 'running',
      budget: 5_000_000,
      until: 'film',
      spentBefore: 1_000_000,
    });

    expect(spendingOf(running)).toEqual({
      spent: 2_000_000,
      reserved: 800_000,
      total: 3_000_000,
      budget: 5_000_000,
      needs: undefined,
    });
  });

  test('a render halted on its budget says what the next step needed', () => {
    const halted = viewWith({ kind: 'halted', reason: 'budget', needs: 640_000 });

    expect(spendingOf(halted)).toMatchObject({
      spent: 3_000_000,
      budget: undefined,
      needs: 640_000,
    });
  });

  test('a stop needs nothing more', () => {
    const stopped = viewWith({ kind: 'halted', reason: 'stopped', needs: 0 });

    expect(spendingOf(stopped).needs).toBeUndefined();
  });
});

describe('the budget offered for a render', () => {
  test('covers the certain price and the retake allowance, rounded up to ten cents', () => {
    expect(suggestBudget(4_213_000, 1_320_000)).toBe(5_600_000);
    expect(suggestBudget(500_000, 0)).toBe(500_000);
  });
});
