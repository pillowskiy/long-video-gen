import { describe, expect, test } from 'vitest';

import { labelOf } from '../labels.ts';

const card = (name: string, height: number) => ({
  name,
  height,
  segment: 10,
  models: { writer: 'w', reference: 'r', keyframe: 'k', segment: 's' },
});

describe('a profile reads as a short label', () => {
  test('its kind, what sets it apart, and its height, named once', () => {
    expect(labelOf(card('film', 768))).toBe('Film · 768p');
    expect(labelOf(card('film-without-motion', 768))).toBe('Film · no motion · 768p');
    expect(labelOf(card('film-h3-max-turbo-image-to-video', 768))).toBe(
      'Film · h3 max turbo · 768p',
    );
    expect(labelOf(card('eval-h3-max-reference-to-video-480p', 480))).toBe('Eval · h3 max · 480p');
    expect(labelOf(card('smoke', 480))).toBe('Smoke · 480p');
  });
});
