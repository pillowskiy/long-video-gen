import { z } from 'zod';

import type { Raster } from '#codec.ts';

import { mean, median, quantile } from './statistics.ts';

/** How a film is measured: frames this wide, speeds in pixels a frame at that width, sound at this rate. */
export const MEASURED = { width: 576, rate: 32_000 };

/**
 * What a film shows, one value a frame: the camera's velocity, the subject's speed against it and
 * what motion cannot explain (the first frame has no motion), the change of the picture from the
 * frame before, its detail as the mean absolute Laplacian, the sound's level in dB, and the sound's
 * level in each octave band.
 */
export type Measures = {
  fps: number;
  cameraX: number[];
  cameraY: number[];
  subject: number[];
  unexplained: number[];
  change: number[];
  detail: number[];
  sound: number[];
  bands: number[][];
};

const values = z.array(z.number());

/** The measures as they are kept, read back to draw a debug film. */
export const measuresSchema: z.ZodType<Measures> = z.object({
  fps: z.number(),
  cameraX: values,
  cameraY: values,
  subject: values,
  unexplained: values,
  change: values,
  detail: values,
  sound: values,
  bands: z.array(values),
});

// Block motion runs on a copy at half the width: blocks of 16 px, searched 6 px across and 3 down
// around the camera's last motion, 22 px from the edges.
const BLOCK = 16;
const REACH = { x: 6, y: 3 };
const MARGIN = 22;
// The subject is the share of blocks that move most against the camera; what motion cannot
// explain is the share of blocks matched worst.
const SHARE = 0.15;
const QUIET = -90;

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

const topShare = (values: number[]) => {
  const sorted = [...values].sort((a, b) => b - a);
  return mean(sorted.slice(0, Math.max(1, Math.floor(sorted.length * SHARE))));
};

function halve({ width, height, data }: Raster): Raster {
  const half = { width: Math.floor(width / 2), height: Math.floor(height / 2) };
  const out = new Uint8Array(half.width * half.height);
  for (let y = 0; y < half.height; y++) {
    for (let x = 0; x < half.width; x++) {
      const at = 2 * y * width + 2 * x;
      const sum = (data[at] ?? 0) + (data[at + 1] ?? 0) + (data[at + width] ?? 0);
      out[y * half.width + x] = Math.round((sum + (data[at + width + 1] ?? 0)) / 4);
    }
  }
  return { ...half, data: out };
}

function detailOf({ width, height, data }: Raster): number {
  let sum = 0;
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const at = y * width + x;
      const around =
        (data[at - 1] ?? 0) +
        (data[at + 1] ?? 0) +
        (data[at - width] ?? 0) +
        (data[at + width] ?? 0);
      sum += Math.abs(4 * (data[at] ?? 0) - around);
    }
  }
  return sum / ((width * height) / 4);
}

function changeOf(frame: Raster, before: Raster): number {
  let sum = 0;
  for (let at = 0; at < frame.data.length; at += 3) {
    sum += Math.abs((frame.data[at] ?? 0) - (before.data[at] ?? 0));
  }
  return sum / (frame.data.length / 3);
}

type Motion = { x: number; y: number };

type Block = { frame: Raster; before: Raster; left: number; top: number };

/**
 * How badly a block matches the frame before, shifted: the sum of absolute differences. It stops
 * counting once the sum passes the best found so far, since that shift has lost already.
 */
function costOf({ frame, before, left, top }: Block, dx: number, dy: number, best = Infinity) {
  const { width, height, data } = frame;
  const inside =
    left - dx >= 0 && left - dx + BLOCK <= width && top - dy >= 0 && top - dy + BLOCK <= height;
  let sum = 0;

  // Most blocks are searched well inside the frame, where no pixel needs clamping.
  if (inside) {
    for (let y = top; y < top + BLOCK; y++) {
      const row = y * width + left;
      const from = (y - dy) * width + left - dx;
      for (let x = 0; x < BLOCK; x++) {
        const difference = (data[row + x] ?? 0) - (before.data[from + x] ?? 0);
        sum += difference < 0 ? -difference : difference;
      }
      if (sum >= best) return sum;
    }
    return sum;
  }

  for (let y = top; y < top + BLOCK; y++) {
    const from = Math.min(height - 1, Math.max(0, y - dy)) * width;
    for (let x = left; x < left + BLOCK; x++) {
      const across = Math.min(width - 1, Math.max(0, x - dx));
      const difference = (data[y * width + x] ?? 0) - (before.data[from + across] ?? 0);
      sum += difference < 0 ? -difference : difference;
    }
  }
  return sum;
}

/** Each block's best shift from the frame before, to a tenth of a pixel, and how badly it matched. */
function blocksOf(frame: Raster, before: Raster, guess: Motion) {
  const { width, height } = frame;
  const flows: Motion[] = [];
  const misses: number[] = [];

  for (let top = MARGIN; top + BLOCK + MARGIN <= height; top += BLOCK) {
    for (let left = MARGIN; left + BLOCK + MARGIN <= width; left += BLOCK) {
      const block = { frame, before, left, top };
      const cost = (dx: number, dy: number) => costOf(block, dx, dy);

      let best = Number.POSITIVE_INFINITY;
      let found = { x: 0, y: 0 };
      const centre = { x: Math.round(guess.x), y: Math.round(guess.y) };
      for (let dy = centre.y - REACH.y; dy <= centre.y + REACH.y; dy++) {
        for (let dx = centre.x - REACH.x; dx <= centre.x + REACH.x; dx++) {
          const tried = costOf(block, dx, dy, best);
          if (tried < best) {
            best = tried;
            found = { x: dx, y: dy };
          }
        }
      }
      misses.push(best / (BLOCK * BLOCK));

      // The parabola through the best cost and its neighbours puts the shift between pixels.
      const between = (left: number, right: number) => {
        const curve = left - 2 * best + right;
        return curve > 0 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curve))) : 0;
      };
      flows.push({
        x: found.x + between(cost(found.x - 1, found.y), cost(found.x + 1, found.y)),
        y: found.y + between(cost(found.x, found.y - 1), cost(found.x, found.y + 1)),
      });
    }
  }
  return { flows, misses };
}

/** Measures every picture of a film, holding only the frame before. */
export async function measurePictures(
  frames: AsyncIterable<Raster>,
  fps: number,
): Promise<Omit<Measures, 'sound' | 'bands'>> {
  const measures: Omit<Measures, 'sound' | 'bands'> = {
    fps,
    cameraX: [],
    cameraY: [],
    subject: [],
    unexplained: [],
    change: [],
    detail: [],
  };
  let before: { frame: Raster; half: Raster } | undefined;
  let guess: Motion = { x: 0, y: 0 };

  for await (const frame of frames) {
    const half = halve(frame);
    measures.detail.push(round(detailOf(frame)));

    if (!before) {
      measures.cameraX.push(0);
      measures.cameraY.push(0);
      measures.subject.push(0);
      measures.unexplained.push(0);
      measures.change.push(0);
    } else {
      const { flows, misses } = blocksOf(half, before.half, guess);
      const camera = {
        x: median(flows.map((flow) => flow.x)),
        y: median(flows.map((flow) => flow.y)),
      };
      const scale = frame.width / half.width;
      const against = flows.map((flow) => Math.hypot(flow.x - camera.x, flow.y - camera.y));

      measures.cameraX.push(round(camera.x * scale));
      measures.cameraY.push(round(camera.y * scale));
      measures.subject.push(round(topShare(against) * scale));
      measures.unexplained.push(round(topShare(misses)));
      measures.change.push(round(changeOf(frame, before.frame)));
      guess = camera;
    }
    before = { frame, half };
  }
  return measures;
}

/** The sound's level in each frame, in dB of its mean power, never below -90. */
export function levelsOf(samples: Float32Array, rate: number, fps: number, frames: number) {
  return Array.from({ length: frames }, (_, frame) => {
    const from = Math.round((frame / fps) * rate);
    const to = Math.round(((frame + 1) / fps) * rate);
    return round(levelOf(samples, from, to), 1);
  });
}

/** The level in dB of the samples from one index up to another. */
/** The level the slices `slice` samples long between `from` and `to` reach at `share`: the bed, not its peaks. */
export function bedOf(
  samples: Float32Array,
  from: number,
  to: number,
  { slice, share }: { slice: number; share: number },
) {
  const count = Math.max(1, Math.floor((to - from) / slice));
  const levels = Array.from({ length: count }, (_, index) =>
    levelOf(samples, from + index * slice, Math.min(to, from + (index + 1) * slice)),
  );
  return quantile(levels, share);
}

export function levelOf(samples: Float32Array, from: number, to: number) {
  let energy = 0;
  for (let at = from; at < to; at++) energy += (samples[at] ?? 0) ** 2;

  const power = energy / Math.max(1, to - from);
  return Math.max(QUIET, 10 * Math.log10(power + 1e-12));
}
