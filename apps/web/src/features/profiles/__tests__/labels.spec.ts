import { describe, expect, test } from 'vitest';

import { detailOf, labelOf } from '../labels.ts';

const card = (name: string, height: number) => ({
  name,
  height,
  segment: 10,
  least: 45,
  perSecond: 80_000,
  continues: 'frame' as const,
  models: { writer: 'w', reference: 'r', keyframe: 'k', opening: 's', segment: 's' },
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
    expect(labelOf(card('film-extend', 768))).toBe('Film · extend · 768p');
  });
});

describe('a profile says what it is for in words, not ids', () => {
  test('its purpose, its parts and its video models by name', () => {
    expect(
      detailOf({
        ...card('film', 768),
        models: {
          ...card('film', 768).models,
          opening: 'h3-max-reference-to-video',
          segment: 'h3-max-reference-to-video',
        },
      }),
    ).toBe('For finished films. Parts of about 10 s, made with H3 Max, reference to video.');
    expect(
      detailOf({
        ...card('smoke', 480),
        segment: 3,
        models: {
          ...card('smoke', 480).models,
          opening: 'h3-max-reference-to-video',
          segment: 'h3-max-extend',
        },
      }),
    ).toBe(
      'A small film at the lowest price, to try every step. Parts of about 3 s, opened by H3 Max, reference to video; continued by H3 Max, extend.',
    );
  });
});
