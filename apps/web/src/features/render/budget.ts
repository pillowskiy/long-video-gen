import type { FilmView, Micros } from '#shared/api/contract.ts';

/**
 * The money around a film. A running render's budget caps what it spends from its start plus what
 * it holds, so `spent` is that render's share while one runs and the film's total otherwise.
 */
export type Spending = {
  spent: Micros;
  reserved: Micros;
  total: Micros;
  budget: Micros | undefined;
  /** What the next step needed beyond the budget when a render halted on it. */
  needs: Micros | undefined;
};

export function spendingOf({ run, spent, reserved }: FilmView): Spending {
  switch (run.kind) {
    case 'running':
      return {
        spent: spent - run.spentBefore,
        reserved,
        total: spent,
        budget: run.budget,
        needs: undefined,
      };
    case 'halted':
      return {
        spent,
        reserved,
        total: spent,
        budget: undefined,
        needs: run.reason === 'budget' ? run.needs : undefined,
      };
    case 'idle':
      return { spent, reserved, total: spent, budget: undefined, needs: undefined };
  }
}

const TEN_CENTS = 100_000;

/** A budget to offer for what is left: the certain price and the retake allowance, up to ten cents. */
export const suggestBudget = (certain: Micros, retakes: Micros): Micros =>
  Math.ceil((certain + retakes) / TEN_CENTS) * TEN_CENTS;
