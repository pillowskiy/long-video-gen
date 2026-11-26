import { describe, expect, test } from 'vitest';

import type { Description, Segment } from '#shared/api/contract.ts';

import { changesBetween } from '../changes.ts';
import {
  insertAfter,
  remakesOf,
  removeSegment,
  replaceSegment,
  retake,
  selectTake,
} from '../edits.ts';
import { toSequence } from '../sequence.ts';

const segment = (id: string): Segment => ({
  id,
  action: id,
  camera: 'push in',
  sound: 'wind over the ice',
  lines: [],
  shows: ['mira'],
  seconds: 10,
});

const fox: Description = {
  idea: { text: 'A red fox crosses a frozen river at dawn', seconds: 45, aspect: '16:9' },
  bible: {
    look: { style: 'watercolour', mood: 'hushed', camera: 'slow, eye level' },
    references: [{ id: 'mira', name: 'Mira', description: 'a young red fox' }],
  },
  storyboard: {
    opening: { id: 'k0', description: 'Mira at the reeds', shows: ['mira'] },
    segments: ['s1', 's2', 's3'].map(segment),
  },
  takes: {},
};

const read = (description: Description) =>
  toSequence(description)
    .map((beat) => `${beat.label}:${beat.kind === 'keyframe' ? beat.keyframe.id : beat.segment.id}`)
    .join(' ');

const { action, camera, sound, lines, shows, seconds } = segment('new');
const beat = { action, camera, sound, lines, shows, seconds };

describe('the storyboard reads as the opening frame, then each part continuing the one before', () => {
  test('K0 S1 S2 S3', () => {
    expect(read(fox)).toBe('K0:k0 S1:s1 S2:s2 S3:s3');
  });

  test('an inserted segment takes a new id and the place after the one it continues', () => {
    expect(read(insertAfter(fox, 's2', beat))).toBe('K0:k0 S1:s1 S2:s2 S3:s4 S4:s3');
    expect(read(insertAfter(insertAfter(fox, 's1', beat), 's1', beat))).toBe(
      'K0:k0 S1:s1 S2:s5 S3:s4 S4:s2 S5:s3',
    );
  });

  test('a removed segment takes its take with it, and no keyframe goes', () => {
    const removed = removeSegment(retake(fox, 's2'), 's2');

    expect(read(removed)).toBe('K0:k0 S1:s1 S2:s3');
    expect(removed.takes).toEqual({});
  });
});

describe('takes', () => {
  test('a retake selects the next take, and the first take is written as no take', () => {
    const twice = retake(retake(fox, 's2'), 's2');
    expect(twice.takes).toEqual({ s2: 2 });

    expect(selectTake(twice, 's2', 0).takes).toEqual({});
  });
});

describe('what the person changed', () => {
  test('each part once, named as the screens name it after the change', () => {
    const rewritten = replaceSegment(fox, { ...segment('s1'), action: 'faster' });
    const draft = removeSegment(insertAfter(retake(rewritten, 's3'), 's1', beat), 's2');

    expect(changesBetween(fox, draft)).toEqual([
      { id: 's1', label: 'S1', what: 'edited' },
      { id: 's4', label: 'S2', what: 'added' },
      { id: 's3', label: 'S3 · take 2', what: 'take' },
      { id: 's2', label: 'S2', what: 'removed' },
    ]);
  });
});

describe('a new take of a segment, in place or with what follows', () => {
  test('in place, the next segment keeps continuing the take it continued', () => {
    const { inPlace, withTail } = remakesOf(selectTake(fox, 's2', 2), 's2');

    expect(inPlace.takes).toEqual({ s2: 3 });
    expect(inPlace.storyboard.segments[2]?.continues).toEqual({ take: 2 });
    expect(withTail.takes).toEqual({ s2: 3 });
    expect(withTail.storyboard.segments[2]?.continues).toBeUndefined();
  });

  test('a segment that already continues an earlier take keeps it, and the last has no tail', () => {
    const pinned = remakesOf(fox, 's2').inPlace;

    expect(remakesOf(pinned, 's2').inPlace.storyboard.segments[2]?.continues).toEqual({ take: 0 });
    expect(remakesOf(fox, 's3').inPlace).toEqual(remakesOf(fox, 's3').withTail);
  });
});
