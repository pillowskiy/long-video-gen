import type { Micros, Price, Purpose } from '#shared/api/contract.ts';

const MICROS_PER_TENTH_OF_CENT = 1_000;
const MICROS_PER_DOLLAR = 1_000_000;

const toCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const toTenthsOfCent = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

/** Integer micro-dollars as dollars and cents; a tenth of a cent is kept, since a picture costs half a cent. */
export function formatUsd(amount: Micros): string {
  const tenths = Math.round(amount / MICROS_PER_TENTH_OF_CENT);
  const tooSmall = amount > 0 && tenths === 0;
  if (tooSmall) return '<$0.001';

  const wholeCents = tenths % 10 === 0;
  const dollars = tenths / 1_000;
  return wholeCents ? toCents.format(dollars) : toTenthsOfCent.format(dollars);
}

/** Small amounts in cents, as the writer's price reads best; a dollar or more in dollars. */
export function formatCents(amount: Micros): string {
  if (amount >= MICROS_PER_DOLLAR) return formatUsd(amount);

  const cents = Math.round(amount / MICROS_PER_TENTH_OF_CENT) / 10;
  return `${cents}¢`;
}

/** Dollars as a person types them, "$1.50" or "1.5", in micro-dollars; nothing for what is not an amount. */
export function parseUsd(text: string): Micros | undefined {
  const plain = text.trim().replace(/^\$/, '').replaceAll(',', '');
  const isAmount = /^\d+(\.\d{0,6})?$|^\.\d{1,6}$/.test(plain);
  if (!isAmount) return undefined;

  return Math.round(Number(plain) * MICROS_PER_DOLLAR);
}

/** Micro-dollars as the plain dollars an input shows: "5.70", "0.005". */
export function toDollarsText(amount: Micros): string {
  const wholeCents = amount % 10_000 === 0;
  return wholeCents ? (amount / MICROS_PER_DOLLAR).toFixed(2) : String(amount / MICROS_PER_DOLLAR);
}

/** What money pays for, the biggest share first, as the person weighs a price. */
export const PURPOSES: Purpose[] = ['video', 'motion', 'pictures', 'writer'];

/** What a price pays for, in words: "video $0.96 · motion $0.63 · pictures $0.05". */
export function formatPaysFor(price: Price): string {
  return PURPOSES.flatMap((purpose) => {
    const amount = price[purpose] ?? 0;
    return amount > 0 ? [`${purpose} ${formatUsd(amount)}`] : [];
  }).join(' · ');
}
