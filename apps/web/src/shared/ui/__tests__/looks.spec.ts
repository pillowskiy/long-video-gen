import { describe, expect, test } from 'vitest';

import { clashes, colour, colours, contrast, over, type Theme } from '../../../testing/looks.ts';
import { tones } from '../Badge/Badge.tsx';
import { buttonVariants } from '../Button/Button.tsx';

const themes: Theme[] = ['light', 'dark'];

// Every pair a look paints, in each theme and state, over each surface it may sit on.
function faint(looks: Record<string, string>, states: string[], surfaces: string[]) {
  return themes.flatMap((theme) =>
    Object.entries(looks).flatMap(([name, look]) =>
      states.flatMap((state) =>
        surfaces.flatMap((surface) => {
          const { fill, ink } = colours(look, state, theme);
          const beneath = over(fill, colour(surface, theme));
          // A look with no ink of its own writes in the page's.
          const ratio = contrast(ink ?? colour('foreground', theme), beneath);
          return ratio < 4.5
            ? [`${name} ${state || 'at rest'} on ${surface}, ${theme}: ${ratio}`]
            : [];
        }),
      ),
    ),
  );
}

describe('the looks of the shared controls', () => {
  test('each sets one fill and one ink in each state, so the stylesheet never picks', () => {
    const found = [...Object.values(buttonVariants), ...Object.values(tones)].flatMap(clashes);

    expect(found).toEqual([]);
  });

  test('a button’s words read on its fill in both themes, on a page, a card or a surface, at rest and hovered', () => {
    expect(faint(buttonVariants, ['', 'hover'], ['background', 'card', 'surface'])).toEqual([]);
  });

  test('a badge’s words read on its tint on every surface it sits on', () => {
    expect(faint(tones, [''], ['background', 'card', 'surface'])).toEqual([]);
  });
});
