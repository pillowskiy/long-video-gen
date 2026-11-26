import type { Probe } from '#film/events.ts';

/** One clip of a film, whole, and whether its first frame repeats the keyframe the clip before ended on. */
export type Cut = { path: string; dropFirst: boolean };

/** What decodes, measures and encodes media. */
export interface Codec {
  probe(path: string): Promise<Probe>;
  /** Writes the first or last frame of a clip as a lossless image. */
  frame(path: string, at: 'first' | 'last', out: string): Promise<void>;
  /** SSIM of two images, from 0 to 1, at a common small size. */
  similarity(a: string, b: string): Promise<number>;
  /** Joins the cuts into one video at the first clip's size, encoded once. */
  join(cuts: Cut[], fps: number, out: string): Promise<void>;
}
