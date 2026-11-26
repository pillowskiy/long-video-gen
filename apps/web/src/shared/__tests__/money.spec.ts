import { describe, expect, test } from 'vitest';

import { formatCents, formatPaysFor, formatUsd, parseUsd } from '../money.ts';

describe('a price reads as dollars', () => {
  test('whole cents show two decimals, with thousands grouped', () => {
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(800_000)).toBe('$0.80');
    expect(formatUsd(4_210_000)).toBe('$4.21');
    expect(formatUsd(1_234_560_000)).toBe('$1,234.56');
  });

  test('a tenth of a cent is kept, since a picture costs half a cent', () => {
    expect(formatUsd(5_000)).toBe('$0.005');
    expect(formatUsd(1_255_000)).toBe('$1.255');
  });

  test('less than a tenth of a cent rounds to the nearest tenth, and never to zero', () => {
    expect(formatUsd(1_499)).toBe('$0.001');
    expect(formatUsd(1_960)).toBe('$0.002');
    expect(formatUsd(400)).toBe('<$0.001');
  });
});

describe("the writer's price reads in cents", () => {
  test('below a dollar it is cents, a tenth kept', () => {
    expect(formatCents(50_000)).toBe('5¢');
    expect(formatCents(23_400)).toBe('2.3¢');
    expect(formatCents(5_000)).toBe('0.5¢');
  });

  test('a dollar or more reads as dollars', () => {
    expect(formatCents(2_500_000)).toBe('$2.50');
  });
});

describe('a budget is typed in dollars', () => {
  test('with or without a dollar sign, commas and spaces', () => {
    expect(parseUsd('$1.50')).toBe(1_500_000);
    expect(parseUsd(' 0.29 ')).toBe(290_000);
    expect(parseUsd('1,000')).toBe(1_000_000_000);
    expect(parseUsd('.5')).toBe(500_000);
  });

  test('what is not an amount gives nothing', () => {
    expect(parseUsd('')).toBeUndefined();
    expect(parseUsd('-1')).toBeUndefined();
    expect(parseUsd('1.2.3')).toBeUndefined();
    expect(parseUsd('ten')).toBeUndefined();
    expect(parseUsd('0.0000001')).toBeUndefined();
  });
});

describe('a price says what it pays for', () => {
  test('the biggest share first, what it does not pay for left out', () => {
    expect(formatPaysFor({ pictures: 50_000, motion: 630_000, video: 960_000, writer: 0 })).toBe(
      'video $0.96 · motion $0.63 · pictures $0.05',
    );
    expect(formatPaysFor({})).toBe('');
  });
});
