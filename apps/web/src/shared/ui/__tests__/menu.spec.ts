import { describe, expect, test } from 'vitest';

import { menuItemClass } from '../Popover/Popover.tsx';

describe('a menu row grows with its words', () => {
  test('it sets a least height, at every width, and never a fixed one', () => {
    const classes = menuItemClass.split(' ');

    expect(classes).toContain('min-h-9');
    expect(classes).toContain('max-sm:min-h-11');
    expect(classes.filter((name) => /^(?:[a-z-]+:)*h-/.test(name))).toEqual([]);
  });
});
