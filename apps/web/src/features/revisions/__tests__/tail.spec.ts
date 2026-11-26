import { describe, expect, test } from 'vitest';

import {
  insertAfter,
  remakesOf,
  removeSegment,
  replaceLook,
  replaceOpening,
  replaceReference,
  replaceSegment,
  retake,
  selectTake,
} from '#features/description/edits.ts';
import type { Description, Segment } from '#shared/api/contract.ts';

import { fatesOf, madeAgain } from '../tail.ts';

const segment = (id: string, shows = ['mira']): Segment => ({
  id,
  action: id,
  camera: 'push in',
  sound: 'wind',
  lines: [],
  shows,
  seconds: 10,
});

const fox: Description = {
  idea: { text: 'A red fox crosses a frozen river at dawn', seconds: 50, aspect: '16:9' },
  bible: {
    look: { style: 'watercolour', mood: 'hushed', camera: 'slow' },
    references: [
      { id: 'mira', name: 'Mira', description: 'a young red fox' },
      { id: 'pines', name: 'The pines', description: 'dark pines on the far bank' },
    ],
  },
  storyboard: {
    opening: { id: 'k0', description: 'Mira at the reeds', shows: ['mira'] },
    segments: [
      segment('s1'),
      segment('s2'),
      segment('s3', ['mira', 'pines']),
      segment('s4', ['mira', 'pines']),
      segment('s5', ['pines']),
    ],
  },
  takes: {},
};

describe('a fix makes again every part after it, because each part continues the one before', () => {
  test('rewriting a segment makes it and the rest of the film again', () => {
    const rewritten = replaceSegment(fox, { ...segment('s3', ['mira', 'pines']), camera: 'pan' });

    expect(madeAgain(fox, rewritten)).toEqual(['s3', 's4', 's5', 'film']);
  });

  test('a retake of the first segment makes every segment again', () => {
    expect(madeAgain(fox, retake(fox, 's1'))).toEqual(['s1', 's2', 's3', 's4', 's5', 'film']);
  });

  test('redrawing the opening frame, or changing the look, makes everything after it again', () => {
    const redrawn = replaceOpening(fox, {
      id: 'k0',
      description: 'Mira in the snow',
      shows: ['mira'],
    });
    expect(madeAgain(fox, redrawn)).toEqual(['k0', 's1', 's2', 's3', 's4', 's5', 'film']);

    const look = replaceLook(fox, { ...fox.bible.look, mood: 'bright' });
    expect(madeAgain(fox, look)).toEqual([
      'mira',
      'pines',
      'k0',
      's1',
      's2',
      's3',
      's4',
      's5',
      'film',
    ]);
  });

  test('a reference is drawn again, then the film from the first segment that shows it', () => {
    const pines = replaceReference(fox, { id: 'pines', name: 'The pines', description: 'birches' });

    expect(madeAgain(fox, pines)).toEqual(['pines', 's3', 's4', 's5', 'film']);
  });

  test('an inserted segment and every one after it are made; a removed one remakes what follows', () => {
    expect(madeAgain(fox, insertAfter(fox, 's2', segment('new')))).toEqual([
      's6',
      's3',
      's4',
      's5',
      'film',
    ]);
    expect(madeAgain(fox, removeSegment(fox, 's2'))).toEqual(['s3', 's4', 's5', 'film']);
    expect(madeAgain(fox, removeSegment(fox, 's5'))).toEqual(['film']);
  });

  test('a part remade in place is made alone; remade with its tail, every part after it too', () => {
    const { inPlace, withTail } = remakesOf(fox, 's3');

    expect(madeAgain(fox, inPlace)).toEqual(['s3', 'film']);
    expect(madeAgain(fox, withTail)).toEqual(['s3', 's4', 's5', 'film']);
    expect(madeAgain(inPlace, remakesOf(inPlace, 's3').inPlace)).toEqual(['s3', 'film']);
  });

  test('an earlier take is left to the quote, which knows what is still kept', () => {
    const later = retake(fox, 's2');

    expect(madeAgain(later, selectTake(later, 's2', 0))).toEqual([]);
  });
});

describe('the whole film after a fix, part by part', () => {
  test('what comes before is kept, the fix is remade, what follows is made again to follow it', () => {
    const rewritten = replaceSegment(fox, { ...segment('s3', ['mira', 'pines']), camera: 'pan' });

    expect(fatesOf(fox, rewritten)).toEqual({
      sequence: [
        { id: 'k0', fate: 'kept' },
        { id: 's1', fate: 'kept' },
        { id: 's2', fate: 'kept' },
        { id: 's3', fate: 'remade' },
        { id: 's4', fate: 'follows' },
        { id: 's5', fate: 'follows' },
      ],
      redrawn: [],
      joined: true,
    });
  });

  test('a new part is added, and a redrawn reference reaches the parts that show it', () => {
    const pines = replaceReference(fox, { id: 'pines', name: 'The pines', description: 'birches' });

    expect(fatesOf(fox, insertAfter(fox, 's4', segment('new'))).sequence.slice(-3)).toEqual([
      { id: 's4', fate: 'kept' },
      { id: 's6', fate: 'added' },
      { id: 's5', fate: 'follows' },
    ]);
    expect(fatesOf(fox, pines)).toMatchObject({ redrawn: ['pines'], joined: true });
    expect(fatesOf(fox, pines).sequence[3]).toEqual({ id: 's3', fate: 'follows' });
  });
});
