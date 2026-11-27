import { describe, expect, test } from 'vitest';

import { clashes, colour, colours, contrast, over } from '../../../testing/looks.ts';
import { barLooks } from '../components/FilmPlayer/bar.ts';

describe('a chip of the player’s bar', () => {
  test('each look sets one fill and one ink in each state, so the stylesheet never picks', () => {
    const found = Object.values(barLooks).flatMap(clashes);

    expect(found).toEqual([]);
  });

  test('its icon stands out from its fill over a white or a black picture, at rest, hovered and pressed', () => {
    const glass = colours(barLooks.glass, '', 'light').fill;

    const faint = Object.entries(barLooks).flatMap(([name, look]) =>
      ['', 'hover', 'active'].flatMap((state) =>
        ['white', 'black'].flatMap((picture) => {
          // The bare chip sits inside a pane of the glass, the speaker's.
          const frame = colour(picture, 'light');
          const beneath = name === 'bare' ? over(glass, frame) : frame;
          const { fill, ink } = colours(look, state, 'light');
          const ratio = ink ? contrast(ink, over(fill, beneath)) : 0;
          return ratio < 3 ? [`${name} ${state || 'at rest'} over ${picture}: ${ratio}`] : [];
        }),
      ),
    );

    expect(faint).toEqual([]);
  });
});
