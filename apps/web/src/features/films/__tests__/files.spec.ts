import { describe, expect, test } from 'vitest';

import { fileNameOf, slugOf } from '../files.ts';

describe('a film downloads under a name a person can read', () => {
  test('its title in words joined by hyphens, then its length', () => {
    expect(fileNameOf('A fox crosses a frozen river', 50)).toBe(
      'a-fox-crosses-a-frozen-river-0m50s.mp4',
    );
    expect(fileNameOf('The night market', 75.4, 'debug')).toBe('the-night-market-1m15s-debug.mp4');
    expect(fileNameOf('The night market', 33.5, 'measures')).toBe(
      'the-night-market-0m34s-measures.json',
    );
  });

  test('accents and punctuation fall away, and a long title stops at a whole word', () => {
    expect(slugOf('Café — “the lighthouse” keeper’s last night!')).toBe(
      'cafe-the-lighthouse-keeper-s-last-night',
    );
    expect(slugOf('one two three four five six seven eight nine ten eleven twelve thirteen')).toBe(
      'one-two-three-four-five-six-seven-eight-nine-ten-eleven',
    );
    expect(slugOf('—')).toBe('film');
  });
});
