import type { Probe } from '#film/events.ts';

/** One clip of a film, kept whole but for what repeats the clip before it. */
export type Cut = {
  path: string;
  /** Frames at its start that repeat the clip before. */
  drop: number;
  /** The seconds of its sound the film keeps: from where the clip before fell silent to its end. */
  sound: { from: number; to: number };
};

/** How clips become one film: each cropped in the middle to the frame they share, at one rate. */
export type Join = { cuts: Cut[]; width: number; height: number; fps: number; sound: boolean };

/** What decodes, measures and encodes media. */
export interface Codec {
  probe(path: string): Promise<Probe>;
  /** Writes the first or last frame of a clip as a lossless image. */
  frame(path: string, at: 'first' | 'last', out: string): Promise<void>;
  /** SSIM of two images, from 0 to 1, at a common small size. */
  similarity(a: string, b: string): Promise<number>;
  /** Joins the cuts into one video, the pictures end to end and the sounds end to end, encoded once. */
  join(join: Join, out: string): Promise<void>;
  /** A video's sound in one channel at a rate, as samples from -1 to 1. */
  sound(path: string, rate: number): Promise<Float32Array>;
}
