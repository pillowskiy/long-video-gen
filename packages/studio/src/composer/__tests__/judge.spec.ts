import { readFileSync } from 'node:fs';

import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { judge, thresholdDefaults } from '../judge.ts';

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

describe('the judge', () => {
  test.each(['fox-extend', 'fox-plate', 'market-extend'])(
    'gives the seam study its verdicts on the measures of %s',
    (name) => {
      const { fps, perFrame, verdicts, segments } = studied(name);

      const starts = segments.map((segment) => segment.start);
      const { seams, parts } = judge({ fps, ...perFrame }, starts, thresholdDefaults);

      expect(seams.map((seam) => failing(seam.checks))).toEqual(
        verdicts.map((verdict) => failing(verdict.checks)),
      );
      expect(parts.map((part) => part.skips.length)).toEqual(
        segments.map((segment) => segment.skips),
      );
    },
  );
});
