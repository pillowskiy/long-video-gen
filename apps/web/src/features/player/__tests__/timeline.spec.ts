import { describe, expect, test } from 'vitest';

import type { Check, SeamVerdict } from '#shared/api/contract.ts';

import { pathOf, seriesOf } from '../measures.ts';
import { tileAt } from '../thumbnails.ts';
import { formatClock, seamFrom, seamsOn, spanAt, toTimeline } from '../timeline.ts';

describe('the film’s timeline', () => {
  // Five segments joined at 24 fps; each later clip lost its duplicated first frame.
  const starts = [0, 240, 479, 718, 957];
  const probe = { fps: 24, frames: 1_196 };
  const ids = ['s1', 's2', 's3', 's4', 's5'];

  test('each segment runs from its first frame to the next one’s, the last to the film’s end', () => {
    const spans = toTimeline(starts, probe, ids);

    expect(spans.map((span) => [span.label, span.start, span.end])).toEqual([
      ['S1', 0, 10],
      ['S2', 10, 479 / 24],
      ['S3', 479 / 24, 718 / 24],
      ['S4', 718 / 24, 957 / 24],
      ['S5', 957 / 24, 1_196 / 24],
    ]);
  });

  test('a seam belongs to the segment that starts on it, and the end to the last one', () => {
    const spans = toTimeline(starts, probe, ids);

    expect(spanAt(spans, 9.99)?.id).toBe('s1');
    expect(spanAt(spans, 10)?.id).toBe('s2');
    expect(spanAt(spans, 1_196 / 24)?.id).toBe('s5');
  });

  test('frames convert at a fractional rate', () => {
    const [first, second] = toTimeline([0, 240], { fps: 24_000 / 1_001, frames: 480 }, ['a', 'b']);

    expect(first?.end).toBeCloseTo(10.01, 2);
    expect(second?.end).toBeCloseTo(20.02, 2);
  });

  test('a moment reads as minutes and seconds', () => {
    expect(formatClock(7.9)).toBe('0:07');
    expect(formatClock(62)).toBe('1:02');
  });

  test('seam i joins part i and part i + 1, at the frame the composer judged', () => {
    const passed: Check = { value: 1, limit: 2, ok: true };
    const verdict = (frame: number): SeamVerdict => ({
      frame,
      ok: true,
      checks: {
        camera: passed,
        subject: passed,
        snap: passed,
        pop: passed,
        sound: passed,
        level: passed,
        texture: passed,
        detail: passed,
      },
    });
    const spans = toTimeline(starts, probe, ids);

    const seams = seamsOn(spans, [verdict(240), verdict(479)], 24);

    expect(seams.map((seam) => [seam.key, seam.before.label, seam.after.label, seam.time])).toEqual(
      [
        ['s1|s2', 'S1', 'S2', 10],
        ['s2|s3', 'S2', 'S3', 479 / 24],
      ],
    );
    expect(seamFrom(seams, 10, 1)?.key).toBe('s2|s3');
    expect(seamFrom(seams, 10, -1)).toBeUndefined();
    expect(seamFrom(seams, 15, -1)?.key).toBe('s1|s2');
  });
});

describe('the measures under the debug film', () => {
  const measures = {
    fps: 24,
    cameraX: [3, 0, -1],
    cameraY: [4, 0, 0],
    subject: [1, 1, 1],
    unexplained: [0, 0, 0],
    change: [0, 2, 4],
    detail: [5, 5, 5],
    sound: [-90, -30, -10],
    bands: [],
  };

  test('the camera’s speed is the length of its velocity, and silence is drawn at -60 dB', () => {
    const [camera, , , , sound] = seriesOf(measures);

    expect(camera?.values).toEqual([5, 0, 1]);
    expect(sound?.values).toEqual([-60, -30, -10]);
  });

  test('a flat measure still gets a range, and a path is one unit of x per frame', () => {
    const series = seriesOf(measures);
    const subject = series.find((each) => each.name === 'subject');
    const change = series.find((each) => each.name === 'change');

    expect(subject).toMatchObject({ low: 1, high: 2 });
    expect(change && pathOf(change, 10)).toBe('M0 10.00 L1 5.00 L2 0.00');
  });
});

describe('the sprite of thumbnails', () => {
  const thumbnails = {
    sprite: { hash: 'sprite', mime: 'image/jpeg', bytes: 1 },
    every: 1,
    width: 160,
    height: 90,
    columns: 10,
    count: 34,
  };

  test('a moment shows the tile nearest it, counted along rows of ten', () => {
    expect(tileAt(thumbnails, 0)).toEqual({ x: 0, y: 0 });
    expect(tileAt(thumbnails, 12.4)).toEqual({ x: 320, y: 90 });
    expect(tileAt(thumbnails, 99)).toEqual({ x: 480, y: 270 });
  });
});
