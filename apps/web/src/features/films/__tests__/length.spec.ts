import { describe, expect, test } from 'vitest';

import {
  formatLength,
  lengthFor,
  parseLength,
  partsFor,
  presetsFor,
  problemWith,
  snapLength,
} from '../length.ts';

describe('the length of a film', () => {
  test('is typed as seconds or as minutes and seconds', () => {
    expect(parseLength('75')).toBe(75);
    expect(parseLength('75s')).toBe(75);
    expect(parseLength(' 75 S ')).toBe(75);
    expect(parseLength('1:15')).toBe(75);
    expect(parseLength('1:75')).toBeUndefined();
    expect(parseLength('a minute')).toBeUndefined();
  });

  test('reads in seconds below a minute, then in minutes', () => {
    expect(formatLength(50)).toBe('50 s');
    expect(formatLength(60)).toBe('1 min');
    expect(formatLength(75)).toBe('1:15');
    expect(formatLength(120)).toBe('2 min');
  });

  test('rounds to whole parts, the shortest film up to its first whole part', () => {
    expect(snapLength(267, 45, 10)).toBe(270);
    expect(snapLength(45, 45, 10)).toBe(50);
    expect(snapLength(999, 45, 10)).toBe(300);
    expect(snapLength(13, 12, 4)).toBe(12);
  });

  test('offers presets across the whole range, each a whole number of parts', () => {
    expect(presetsFor(45, 10)).toEqual([50, 60, 120, 180, 300]);
    expect(presetsFor(2, 1)).toEqual([2, 60, 120, 180, 300]);
  });

  test('makes parts near the length the profile aims each at', () => {
    expect(partsFor(270, 10)).toEqual({ count: 27, each: 10 });
    expect(partsFor(75, 10)).toEqual({ count: 8, each: 9.4 });
  });

  test('stays within the profile’s shortest film and the longest offered', () => {
    expect(problemWith(30, 45)).toBe('At least 45 s with this profile.');
    expect(problemWith(301, 45)).toBe('Up to 5 min for now.');
    expect(problemWith(undefined, 45)).toMatch(/1:15/);
    expect(problemWith(90, 45)).toBeUndefined();
  });
});

describe('a film is asked in whole parts of its profile, the default too', () => {
  const card = (segment: number, least: number) => ({
    name: 'smoke',
    height: 480,
    segment,
    least,
    perSecond: 0,
    continues: 'extend' as const,
    models: { writer: 'w', reference: 'r', keyframe: 'k', opening: 's', segment: 's' },
  });

  test('the default 50 s is 51 s on 3 s parts, seventeen parts of 3 s, and stays 50 s on 10 s parts', () => {
    expect(lengthFor(50, card(3, 9))).toBe(51);
    expect(partsFor(lengthFor(50, card(3, 9)), 3)).toEqual({ count: 17, each: 3 });
    expect(lengthFor(50, card(10, 45))).toBe(50);
    expect(lengthFor(40, card(3, 9))).toBe(39);
  });
});
