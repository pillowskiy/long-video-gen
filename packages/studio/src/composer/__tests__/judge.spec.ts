import { readFileSync } from 'node:fs';

import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { thresholdDefaults } from '#models/thresholds.ts';

import { judge } from '../judge.ts';
import type { Measures } from '../measures.ts';

const values = z.array(z.number());
const check = z.object({ ok: z.boolean() });
// The seam study's debug films, with the measures and verdicts of the prototype the judge was ported from.
const evidence = z.object({
  fps: z.number(),
  perFrame: z.object({
    cameraX: values,
    cameraY: values,
    subject: values,
    unexplained: values,
    change: values,
    detail: values,
    sound: values,
  }),
  verdicts: z.array(z.object({ ok: z.boolean(), checks: z.record(z.string(), check) })),
  segments: z.array(z.object({ start: z.number(), skips: z.number() })),
});

const studied = (name: string) => {
  const url = new URL(`../../../../../docs/evidence/seams/${name}.debug.json`, import.meta.url);
  const text = readFileSync(url, 'utf8');
  return evidence.parse(JSON.parse(text));
};

const failing = (checks: Record<string, { ok: boolean }>) =>
  Object.entries(checks).flatMap(([name, { ok }]) => (ok ? [] : [name]));
// The prototype predates the newer checks, so a seam is compared on the checks it made.
const PROTOTYPED = new Set(['camera', 'subject', 'snap', 'pop', 'sound', 'detail']);
const prototyped = (checks: Record<string, { ok: boolean }>) =>
  failing(checks).filter((name) => PROTOTYPED.has(name));

describe('the judge', () => {
  test.each(['fox-extend', 'fox-plate', 'market-extend'])(
    'gives the seam study its verdicts on the measures of %s',
    (name) => {
      const { fps, perFrame, verdicts, segments } = studied(name);

      const starts = segments.map((segment) => segment.start);
      const bands = perFrame.change.map(() => []);
      const { seams, parts } = judge({ fps, ...perFrame, bands }, starts, thresholdDefaults);

      expect(seams.map((seam) => prototyped(seam.checks))).toEqual(
        verdicts.map((verdict) => failing(verdict.checks)),
      );
      expect(parts.map((part) => part.skips.length)).toEqual(
        segments.map((segment) => segment.skips),
      );
    },
  );
});

/** Two parts of 48 frames: the camera pans steadily, the picture changes by 5, the sound sits at -30 dB. */
function steady(): Measures {
  const frames = 96;
  const each = (value: number) => Array.from({ length: frames }, () => value);
  return {
    fps: 24,
    cameraX: each(2),
    cameraY: each(0),
    subject: each(1),
    unexplained: each(3),
    change: each(5),
    detail: each(6),
    sound: each(-30),
    bands: Array.from({ length: frames }, () => [-40, -38, -36, -35, -38, -42, -50, -60]),
  };
}
const STARTS = [0, 48];

describe('the judge, on a doubled cadence, a lost bed of sound, a changed texture and a step of level', () => {
  test('a part whose every other frame repeats the one before has doubled frames, not skips or a pop', () => {
    const measures = steady();
    measures.change = measures.change.map((change, frame) =>
      frame < 36 ? change : frame % 2 ? 0.2 : 9.8,
    );

    const { seams, parts } = judge(measures, STARTS, thresholdDefaults);

    expect(parts[0]?.doubled).toEqual([37, 39, 41, 43, 45, 47]);
    expect(parts.flatMap((part) => part.skips)).toEqual([]);
    expect(seams[0]?.checks.pop.ok).toBe(true);
  });

  test('a part 12 dB quieter under its lines than the rest of the film has lost its bed of sound', () => {
    const measures = steady();
    measures.sound = measures.sound.map((level, frame) => (frame < 48 ? level : level - 12));

    const { parts } = judge(measures, STARTS, thresholdDefaults);

    expect(parts.map((part) => part.silence.ok)).toEqual([true, false]);
  });

  test('a seam where the spectrum of the sound changes its shape is judged failed', () => {
    const measures = steady();
    measures.bands = measures.bands.map((levels, frame) =>
      frame < 48 ? levels : levels.map((level, band) => level + (band < 4 ? -8 : 8)),
    );

    const { seams } = judge(measures, STARTS, thresholdDefaults);

    expect(seams[0]?.checks.texture.ok).toBe(false);
    expect(seams[0]?.checks.sound.ok).toBe(true);
  });

  test('a seam where the sound steps 6 dB up fails its level step, and an even level passes', () => {
    const louder = steady();
    louder.sound = louder.sound.map((level, frame) => (frame < 48 ? level : level + 6));

    const stepped = judge(louder, STARTS, thresholdDefaults).seams[0]?.checks.level;
    const even = judge(steady(), STARTS, thresholdDefaults).seams[0]?.checks.level;

    expect(stepped).toEqual({ value: 6, limit: 4, ok: false });
    expect(even?.ok).toBe(true);
  });
});
