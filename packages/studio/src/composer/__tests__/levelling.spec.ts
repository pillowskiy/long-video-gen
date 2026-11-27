import { describe, expect, test } from 'vitest';

import { LEVELLING, rampFor } from '../cuts.ts';
import { bedOf } from '../measures.ts';

const RATE = 32_000;
const tone = (seconds: number, db: number) =>
  Array.from(
    { length: Math.round(seconds * RATE) },
    (_, at) => Math.sqrt(2) * 10 ** (db / 20) * Math.sin((2 * Math.PI * 220 * at) / RATE),
  );

describe('levelling a seam', () => {
  test('a word at the end of a part does not set the level the next part is ramped to', () => {
    // The last second and a half: rain at -40 dB under a line at -12 dB that ends at the seam.
    const end = new Float32Array([...tone(0.6, -40), ...tone(0.9, -12)]);
    const next = new Float32Array(tone(1.5, -40));
    const bed = { slice: Math.round(LEVELLING.slice * RATE), share: LEVELLING.quantile };

    const before = bedOf(end, 0, end.length, bed);
    const after = bedOf(next, 0, next.length, bed);

    expect(before).toBeCloseTo(-40, 0);
    expect(rampFor(before, after)).toBeUndefined();
  });
});
