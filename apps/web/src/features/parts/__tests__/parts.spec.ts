import { describe, expect, test } from 'vitest';

import type { Description, Part, PartStatus, PartVerdict } from '#shared/api/contract.ts';

import { actionsFor, flagsOf, progressOf, statusLooks, troubleOf } from '../parts.ts';
import { stripOf } from '../strip.ts';

const part = (kind: Part['kind'], status: PartStatus, reason?: string): Part => ({
  key: `${kind}-key`,
  kind,
  of: `${kind}-id`,
  status,
  ...(reason ? { reason } : {}),
});

describe('what a person may do with a part', () => {
  test('a segment is remade, inserted after or removed', () => {
    expect(actionsFor(part('segment', 'made'), { segments: 5 })).toEqual([
      'remake',
      'insert-after',
      'remove',
    ]);
    expect(actionsFor(part('keyframe', 'waiting'), { segments: 5 })).toEqual(['remake']);
  });

  test('a film keeps its one segment', () => {
    expect(actionsFor(part('segment', 'made'), { segments: 1 })).not.toContain('remove');
  });

  test('a request in flight is left alone, and one of unknown outcome is resolved first', () => {
    expect(actionsFor(part('segment', 'sending'), { segments: 5 })).toEqual([]);
    expect(actionsFor(part('keyframe', 'submitted'), { segments: 5 })).toEqual([]);
    expect(actionsFor(part('segment', 'unknown'), { segments: 5 })).toEqual(['resolve']);
    expect(actionsFor(part('writer', 'unknown'), { segments: 0 })).toEqual(['resolve']);
  });

  test('a failed writer is redrafted, and local steps have nothing of their own to change', () => {
    expect(actionsFor(part('writer', 'failed'), { segments: 0 })).toEqual(['redraft']);
    expect(actionsFor(part('writer', 'made'), { segments: 0 })).toEqual([]);
    expect(actionsFor(part('film', 'failed'), { segments: 5 })).toEqual([]);
    expect(actionsFor(part('frame', 'made'), { segments: 5 })).toEqual([]);
    expect(actionsFor(part('sound', 'made'), { segments: 5 })).toEqual([]);
    expect(actionsFor(part('judge', 'failed'), { segments: 5 })).toEqual([]);
  });
});

describe('a part that is stuck says why and what comes next', () => {
  test('a refusal keeps the provider’s words, colons included', () => {
    const refused = part('segment', 'failed', 'refused: content checker: flagged frame');

    expect(troubleOf(refused)).toMatchObject({
      title: 'Refused',
      reason: 'content checker: flagged frame',
    });
  });

  test('an unknown outcome says its price stays reserved', () => {
    const trouble = troubleOf(part('segment', 'unknown', 'the connection reset'));

    expect(trouble?.reason).toBe('the connection reset');
    expect(trouble?.next).toMatch(/reserved/);
  });

  test('a writer that failed is drafted again rather than retaken', () => {
    const broken = part('writer', 'failed', 'broken: the answer did not match the storyboard');

    expect(troubleOf(broken)).toMatchObject({
      title: 'Unusable result',
      reason: 'the answer did not match the storyboard',
      next: expect.stringMatching(/^Draft it again/),
    });
  });

  test('a part that is not stuck has no trouble', () => {
    expect(troubleOf(part('segment', 'made'))).toBeUndefined();
  });

  test('every state has a label, and only requests in flight look busy', () => {
    const busy = Object.entries(statusLooks).filter(([, look]) => look.busy);

    expect(busy.map(([status]) => status)).toEqual(['sending', 'submitted']);
  });
});

describe('the strip', () => {
  const segment = (id: string) => ({
    id,
    action: id,
    camera: 'pan',
    sound: '',
    lines: [],
    shows: ['mira'],
    seconds: 10,
  });
  const description: Description = {
    idea: { text: 'fox', seconds: 45, aspect: '16:9' },
    bible: {
      look: { style: 'a', mood: 'b', camera: 'c' },
      references: [{ id: 'mira', name: 'Mira', description: 'a fox' }],
    },
    storyboard: {
      opening: { id: 'k0', description: 'dawn', shows: ['mira'] },
      segments: [segment('s1'), segment('s2')],
    },
    takes: {},
  };
  const asset = (hash: string) => ({ hash, mime: 'image/png', bytes: 1 });
  const image = (hash: string) => ({ kind: 'image' as const, asset: asset(hash) });
  const probe = { width: 1, height: 1, fps: 24, frames: 240, sound: 0 };

  test('reads K0 S1 S2, each segment standing as the frame it continues from', () => {
    const parts: Part[] = [
      { key: 'r', kind: 'reference', of: 'mira', status: 'made', output: image('mira') },
      { key: 'a', kind: 'keyframe', of: 'k0', status: 'made', output: image('dawn') },
      {
        key: 'b',
        kind: 'segment',
        of: 's1',
        status: 'made',
        output: { kind: 'clip', asset: asset('clip'), probe },
      },
      { key: 'c', kind: 'frame', of: 's1', status: 'made', output: image('last of s1') },
      { key: 'd', kind: 'segment', of: 's2', status: 'submitted' },
      { key: 'e', kind: 'film', status: 'waiting' },
    ];

    const strip = stripOf(parts, description);

    expect(
      strip.sequence.map((tile) => [tile.label, tile.part?.key, tile.poster, tile.clip]),
    ).toEqual([
      ['K0', 'a', 'dawn', undefined],
      ['S1', 'b', 'dawn', 'clip'],
      ['S2', 'd', 'last of s1', undefined],
    ]);
    expect(strip.references.map((tile) => tile.label)).toEqual(['Mira']);
    expect(strip.film?.key).toBe('e');
  });

  test('on an extend profile, with no frame to open on, a made part stands as its own clip', () => {
    const clip = (hash: string) => ({ kind: 'clip' as const, asset: asset(hash), probe });
    const parts: Part[] = [
      { key: 'a', kind: 'keyframe', of: 'k0', status: 'made', output: image('dawn') },
      { key: 'b', kind: 'segment', of: 's1', status: 'made', output: clip('s1 clip') },
      { key: 'd', kind: 'segment', of: 's2', status: 'submitted' },
    ];

    const [opening, first, second] = stripOf(parts, description).sequence;

    expect([opening?.still, first?.still, second?.still]).toEqual([
      { kind: 'image', hash: 'dawn' },
      { kind: 'image', hash: 'dawn' },
      undefined,
    ]);
    expect(stripOf(parts.slice(1), description).sequence[1]?.still).toEqual({
      kind: 'clip',
      hash: 's1 clip',
    });
  });

  test('a part remade in place stands as its new take, the later of the two in the plan', () => {
    const clip = (hash: string) => ({ kind: 'clip' as const, asset: asset(hash), probe });
    const parts: Part[] = [
      { key: 'a', kind: 'keyframe', of: 'k0', status: 'made', output: image('dawn') },
      { key: 'old', kind: 'segment', of: 's1', status: 'made', output: clip('old take') },
      { key: 'f', kind: 'frame', of: 's1', status: 'made', output: image('last of s1') },
      { key: 't', kind: 'sound', of: 's1', status: 'made' },
      { key: 'new', kind: 'segment', of: 's1', status: 'ready' },
      { key: 'd', kind: 'segment', of: 's2', status: 'made', output: clip('s2') },
    ];

    const [, first, second] = stripOf(parts, description).sequence;

    expect([first?.part?.key, second?.part?.key, second?.poster]).toEqual([
      'new',
      'd',
      'last of s1',
    ]);
  });
});

describe('what the composer flagged in a part', () => {
  const check = (value: number, limit: number) => ({ value, limit, ok: value <= limit });
  const verdict = (flagged: Partial<PartVerdict>): PartVerdict => ({
    start: 124,
    end: 260,
    skips: [],
    doubled: [],
    swing: check(28, 40),
    silence: check(2, 8),
    ok: true,
    ...flagged,
  });

  test('frames skipped or doubled, a swing and a lost bed of sound, each against its limit', () => {
    const flagged = verdict({
      skips: [210],
      doubled: [130, 132, 134],
      swing: check(74, 40),
      silence: check(19.6, 8),
      ok: false,
    });

    expect(flagsOf(flagged).map(({ name, label, limit }) => [name, label, limit])).toEqual([
      ['skips', '1 frame skipped', undefined],
      ['doubled', '3 frames doubled', undefined],
      ['swing', 'Speed swings 74%', '40%'],
      ['silence', 'Sound bed 20 dB quieter', '8 dB'],
    ]);
    expect(flagsOf(verdict({}))).toEqual([]);
    expect(flagsOf(undefined)).toEqual([]);
  });
});

describe('where a render stands along the film', () => {
  const at = (...statuses: PartStatus[]) =>
    statuses.map((status, index) => ({ label: `S${index + 1}`, part: part('segment', status) }));

  test('the part being made, and the ones after it that wait for it', () => {
    expect(progressOf(at('made', 'submitted', 'waiting', 'waiting'))).toBe(
      'Making S2; S3 to S4 wait for it.',
    );
    expect(progressOf(at('made', 'made', 'sending', 'waiting'))).toBe(
      'Making S3; S4 waits for it.',
    );
  });

  test('a part that is stuck holds back the rest', () => {
    expect(progressOf(at('made', 'failed', 'waiting'))).toBe('S2 needs you; S3 waits for it.');
  });

  test('a film made through', () => {
    expect(progressOf(at('made', 'made'))).toBe(
      'Every part is made, each continuing the one before it.',
    );
  });
});
