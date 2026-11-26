import { segmentLabel } from '#features/description/sequence.ts';
import type { Probe, SeamVerdict } from '#shared/api/contract.ts';

/** A segment on the film's timeline, in seconds. */
export type Span = { id: string; label: string; start: number; end: number };

/** A judged seam on the timeline: its name, "s4|s5", when it falls, and the two parts it joins. */
export type Seam = { key: string; verdict: SeamVerdict; time: number; before: Span; after: Span };

/**
 * The film's segments on its timeline. The composer reports the frame each segment starts on,
 * in film order, and the last one runs to the film's last frame.
 */
export function toTimeline(
  starts: number[],
  { fps, frames }: Pick<Probe, 'fps' | 'frames'>,
  ids: string[],
): Span[] {
  return starts.flatMap((start, index) => {
    const id = ids[index];
    if (id === undefined) return [];

    const end = starts[index + 1] ?? frames;
    return [{ id, label: segmentLabel(index), start: start / fps, end: end / fps }];
  });
}

/** The seams the composer judged, in film order: seam i joins span i and span i + 1. */
export function seamsOn(spans: Span[], verdicts: SeamVerdict[], fps: number): Seam[] {
  return verdicts.flatMap((verdict, index) => {
    const before = spans[index];
    const after = spans[index + 1];
    if (!before || !after) return [];

    return [{ key: `${before.id}|${after.id}`, verdict, time: verdict.frame / fps, before, after }];
  });
}

/** The segment playing at a moment; the last one holds through the film's very end. */
export const spanAt = (spans: Span[], seconds: number): Span | undefined =>
  spans.findLast((span) => span.start <= seconds);

// Within half a frame a seam counts as the one the playhead is on, so "next" moves past it.
const HALF_FRAME = 1 / 48;

/** The seam after the moment, or before it, to step through the film seam by seam. */
export function seamFrom(seams: Seam[], seconds: number, direction: 1 | -1): Seam | undefined {
  return direction === 1
    ? seams.find((seam) => seam.time > seconds + HALF_FRAME)
    : seams.findLast((seam) => seam.time < seconds - HALF_FRAME);
}

/** A moment as the player shows it: 0:07, 1:02. */
export function formatClock(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
