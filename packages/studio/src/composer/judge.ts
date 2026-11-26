import type { Check, PartVerdict, SeamVerdict } from '#film/events.ts';

import type { Measures } from './measures.ts';
import { mean, median, quantile } from './statistics.ts';

/**
 * How seams and parts are judged. A seam is judged against what the same film does inside its
 * parts, never against a fixed number alone; each floor keeps a still shot's tiny changes quiet.
 */
export type Thresholds = {
  /** Frames on each side of a seam that a speed is averaged over, about half a second. */
  window: number;
  /** The step of the mean speed at a seam, in percent, against the film's inside steps at a quantile. */
  speed: { quantile: number; floor: number };
  /** What motion cannot explain at a seam against its neighbourhood, against the inside at a quantile. */
  snap: { quantile: number; floor: number };
  /** How much more one frame changes than its neighbours, and by how much at the least. */
  pop: { ratio: number; floor: number };
  /** A frame that changes less than this share of either neighbour, while both change at least `floor`. */
  doubled: { ratio: number; floor: number };
  /** How far the sound may dip at a seam below its level around it, in dB. */
  dip: number;
  /** The step of the sound's spectrum at a seam, in dB, against the film's inside steps at a quantile. */
  texture: { quantile: number; floor: number };
  /** How much the detail may step at a seam, in percent. */
  detail: number;
  /** How much a part's camera speed may swing over its half seconds, in percent of its mean. */
  swing: number;
  /** How far, in dB, a part's quietest frames (at a quantile) may lie below the other parts'. */
  silence: { quantile: number; below: number };
};

export const thresholdDefaults: Thresholds = {
  window: 12,
  speed: { quantile: 0.95, floor: 10 },
  snap: { quantile: 0.99, floor: 1.2 },
  pop: { ratio: 1.6, floor: 1 },
  // A cadence that halves fades in and out over a few frames, so a half-repeated frame counts too.
  doubled: { ratio: 0.65, floor: 1 },
  dip: 15,
  texture: { quantile: 0.95, floor: 3 },
  detail: 10,
  // Not calibrated yet: the parts a person saw as jerky swung 48 to 79%.
  swing: 40,
  // A part that lost the bed of sound sat 20 dB under the others; parts that kept it, within 5.
  silence: { quantile: 0.1, below: 8 },
};

// Detail is compared over a quarter of a second on each side of a seam.
const DETAIL_FRAMES = 6;

const round = (value: number) => Number(value.toFixed(2));

const within = (value: number, limit: number): Check => ({
  value: round(value),
  limit: round(limit),
  ok: value <= limit,
});

/** The bands' levels with their mean taken away, so a change of loudness alone is not a change of texture. */
function shapeOf(bands: number[][]): number[] {
  const width = bands[0]?.length ?? 0;
  const means = Array.from({ length: width }, (_, band) =>
    mean(bands.map((levels) => levels[band] ?? 0)),
  );
  const level = mean(means);
  return means.map((each) => each - level);
}

/** Each seam and each part of a film, judged from its measures and the frames where its segments start. */
export function judge(
  measures: Measures,
  starts: number[],
  thresholds: Thresholds,
): { seams: SeamVerdict[]; parts: PartVerdict[] } {
  const { window, speed, snap, pop, doubled, texture } = thresholds;
  const { change, unexplained, subject, sound, detail, bands } = measures;
  const frames = change.length;
  const seams = starts.slice(1);
  const camera = measures.cameraX.map((x, frame) => Math.hypot(x, measures.cameraY[frame] ?? 0));
  const at = (values: number[], frame: number) => values[frame] ?? 0;
  const isNearSeam = (frame: number, reach: number) =>
    seams.some((seam) => Math.abs(frame - seam) <= reach);
  const inside = (from: number, to: number, reach: number) =>
    Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index).filter(
      (frame) => !isNearSeam(frame, reach),
    );

  // A frame that changes much less than both frames beside it repeats the one before: a doubled cadence.
  const around = (frame: number) => (at(change, frame - 1) + at(change, frame + 1)) / 2;
  const isDoubled = (frame: number) => {
    const beside = Math.min(at(change, frame - 1), at(change, frame + 1));
    const moving = frame > 1 && frame < frames - 1 && beside >= doubled.floor;
    return moving && at(change, frame) < doubled.ratio * beside;
  };
  const repeats = new Set(
    Array.from({ length: frames }, (_, frame) => frame).filter((frame) => isDoubled(frame)),
  );
  // Next to a repeated frame, a frame carries two frames of motion, which is no skip.
  const isBesideRepeat = (frame: number) =>
    repeats.has(frame) || repeats.has(frame - 1) || repeats.has(frame + 1);

  const stepOf = (values: number[], frame: number) => {
    const before = mean(values.slice(Math.max(1, frame - window), frame));
    const after = mean(values.slice(frame, frame + window));
    return (100 * Math.abs(after - before)) / Math.max(0.5, before, after);
  };
  const joltOf = (frame: number) => ({
    ratio: at(change, frame) / Math.max(0.1, around(frame)),
    excess: at(change, frame) - around(frame),
  });
  const snapOf = (frame: number) => {
    const local = median(unexplained.slice(Math.max(1, frame - window), frame + window));
    return at(unexplained, frame) / Math.max(0.1, local);
  };
  const textureOf = (frame: number) => {
    const before = shapeOf(bands.slice(Math.max(0, frame - window), frame));
    const after = shapeOf(bands.slice(frame, frame + window));
    return mean(before.map((level, band) => Math.abs(level - (after[band] ?? 0))));
  };

  const limitOf = (
    steps: number[],
    { quantile: share, floor }: { quantile: number; floor: number },
  ) => Math.max(floor, quantile(steps, share));
  const away = inside(window + 1, frames - window, window);
  const cameraLimit = limitOf(
    away.map((frame) => stepOf(camera, frame)),
    speed,
  );
  const subjectLimit = limitOf(
    away.map((frame) => stepOf(subject, frame)),
    speed,
  );
  const textureLimit = limitOf(
    away.map((frame) => textureOf(frame)),
    texture,
  );
  const snapLimit = limitOf(
    inside(2, frames, 2).map((frame) => snapOf(frame)),
    snap,
  );

  const isPop = (frame: number) => {
    const { ratio, excess } = joltOf(frame);
    return ratio > pop.ratio && excess > pop.floor && !isBesideRepeat(frame);
  };
  const skips = inside(2, frames - 1, 1).filter(isPop);

  const verdicts = seams.map((seam): SeamVerdict => {
    const level = median(sound.slice(Math.max(0, seam - window), seam + window));
    const lowest = Math.min(...sound.slice(Math.max(0, seam - 1), seam + 2));
    const before = mean(detail.slice(Math.max(0, seam - DETAIL_FRAMES), seam));
    const after = mean(detail.slice(seam, seam + DETAIL_FRAMES));
    const checks = {
      camera: within(stepOf(camera, seam), cameraLimit),
      subject: within(stepOf(subject, seam), subjectLimit),
      snap: within(snapOf(seam), snapLimit),
      pop: { value: round(joltOf(seam).ratio), limit: pop.ratio, ok: !isPop(seam) },
      sound: within(level - lowest, thresholds.dip),
      texture: within(textureOf(seam), textureLimit),
      detail: within((100 * Math.abs(after - before)) / Math.max(0.1, before), thresholds.detail),
    };
    const ok = Object.values(checks).every((check) => check.ok);
    return { frame: seam, ok, checks };
  });

  // Speech comes and goes, so the bed of sound under it is read from each part's quietest frames.
  const beds = starts.map((start, index) =>
    quantile(sound.slice(start, starts[index + 1] ?? frames), thresholds.silence.quantile),
  );
  const parts = starts.map((start, index): PartVerdict => {
    const end = starts[index + 1] ?? frames;
    const halves: number[] = [];
    for (let frame = start + 1; frame + window <= end; frame++) {
      halves.push(mean(camera.slice(frame, frame + window)));
    }
    const spread = quantile(halves, 0.9) - quantile(halves, 0.1);
    const swung = within(
      (100 * spread) / Math.max(0.5, mean(camera.slice(start + 1, end))),
      thresholds.swing,
    );
    const others = beds.filter((_, other) => other !== index);
    const below = others.length > 0 ? median(others) - (beds[index] ?? 0) : 0;
    const silence = within(below, thresholds.silence.below);
    const skipped = skips.filter((frame) => frame >= start && frame < end);
    const repeated = [...repeats].filter((frame) => frame >= start && frame < end);
    const ok = swung.ok && silence.ok && skipped.length === 0 && repeated.length === 0;
    return { start, end, skips: skipped, doubled: repeated, swing: swung, silence, ok };
  });

  return { seams: verdicts, parts };
}
