/** Money in integer micro-dollars, so sums stay exact and travel as plain JSON numbers. */
export type Micros = number;

export const fromUsd = (usd: number): Micros => Math.round(usd * 1_000_000);

export const toUsd = (amount: Micros): number => amount / 1_000_000;
