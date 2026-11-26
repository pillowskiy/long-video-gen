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
  /** How far the sound may dip at a seam below its level around it, in dB. */
  dip: number;
  /** How much the detail may step at a seam, in percent. */
  detail: number;
  /** How much a part's camera speed may swing over its half seconds, in percent of its mean. */
  swing: number;
};

export const thresholdDefaults: Thresholds = {
  window: 12,
  speed: { quantile: 0.95, floor: 10 },
  snap: { quantile: 0.99, floor: 1.2 },
  pop: { ratio: 1.6, floor: 1 },
  dip: 15,
  detail: 10,
  // Not calibrated yet: the parts a person saw as jerky swung 48 to 79%.
  swing: 40,
};

// Detail is compared over a quarter of a second on each side of a seam.
const DETAIL_FRAMES = 6;

const round = (value: number) => Number(value.toFixed(2));

const within = (value: number, limit: number): Check => ({
  value: round(value),
  limit: round(limit),
  ok: value <= limit,
});

/** Each seam and each part of a film, judged from its measures and the frames where its segments start. */
export function judge(
  measures: Measures,
  starts: number[],
  thresholds: Thresholds,
): { seams: SeamVerdict[]; parts: PartVerdict[] } {
  const { window, speed, snap, pop } = thresholds;
  const { change, unexplained, subject, sound, detail } = measures;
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

  const stepOf = (values: number[], frame: number) => {
    const before = mean(values.slice(Math.max(1, frame - window), frame));
    const after = mean(values.slice(frame, frame + window));
    return (100 * Math.abs(after - before)) / Math.max(0.5, before, after);
  };
  const joltOf = (frame: number) => {
    const around = (at(change, frame - 1) + at(change, frame + 1)) / 2;
    return { ratio: at(change, frame) / Math.max(0.1, around), excess: at(change, frame) - around };
  };
  const snapOf = (frame: number) => {
    const local = median(unexplained.slice(Math.max(1, frame - window), frame + window));
    return at(unexplained, frame) / Math.max(0.1, local);
  };

  const speedLimit = (values: number[]) => {
    const steps = inside(window + 1, frames - window, window).map((frame) => stepOf(values, frame));
    return Math.max(speed.floor, quantile(steps, speed.quantile));
  };
  const cameraLimit = speedLimit(camera);
  const subjectLimit = speedLimit(subject);
  const snapLimit = Math.max(
    snap.floor,
    quantile(
      inside(2, frames, 2).map((frame) => snapOf(frame)),
      snap.quantile,
    ),
  );

  const isPop = (frame: number) => {
    const { ratio, excess } = joltOf(frame);
    return ratio > pop.ratio && excess > pop.floor;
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
      detail: within((100 * Math.abs(after - before)) / Math.max(0.1, before), thresholds.detail),
    };
    const ok = Object.values(checks).every((check) => check.ok);
    return { frame: seam, ok, checks };
  });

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
    const skipped = skips.filter((frame) => frame >= start && frame < end);
    return { start, end, skips: skipped, swing: swung, ok: swung.ok && skipped.length === 0 };
  });

  return { seams: verdicts, parts };
}
