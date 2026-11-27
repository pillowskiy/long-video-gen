import type { Probe } from '#film/events.ts';

/** A gain in dB a sound starts at, returning linearly to none over so many seconds. */
export type Ramp = { db: number; seconds: number };

/** One clip of a film, kept whole but for what repeats the clip before it. */
export type Cut = {
  path: string;
  /** Frames at its start that repeat the clip before. */
  drop: number;
  /**
   * The seconds of its sound the film keeps: from where the clip before fell silent to its end,
   * and the ramp of level that meets the clip before.
   */
  sound: { from: number; to: number; level?: Ramp };
};

/** How clips become one film: each cropped in the middle to the frame they share, at one rate. */
export type Join = { cuts: Cut[]; width: number; height: number; fps: number; sound: boolean };

/** How a sheet of thumbnails is laid out: a frame every `every` seconds, `count` of them, `columns` to a row. */
export type Sheet = { every: number; width: number; columns: number; count: number };

/** A picture decoded to bytes: one a pixel in grey, three in RGB, row after row. */
export type Raster = { width: number; height: number; data: Uint8Array };

/** What decodes, cuts and encodes media. */
export interface Codec {
  probe(path: string): Promise<Probe>;
  /** Writes the last frame of a clip as a lossless image. */
  frame(path: string, out: string): Promise<void>;
  /** Writes the last seconds of a clip, picture and sound, as a clip of its own. */
  tail(path: string, seconds: number, out: string): Promise<void>;
  /** Writes the last seconds of a clip's sound, counted from where its sound ends, as WAV. */
  tailSound(path: string, seconds: number, out: string): Promise<void>;
  /** Joins the cuts into one video, the pictures end to end and the sounds end to end, encoded once. */
  join(join: Join, out: string): Promise<void>;
  /** A video's frames scaled to a width, in grey or in RGB, one after another. */
  frames(path: string, width: number, colour: 'grey' | 'rgb'): AsyncIterable<Raster>;
  /** A video's sound in one channel at a rate, as samples from -1 to 1. */
  sound(path: string, rate: number): Promise<Float32Array>;
  /** Writes a frame every `every` seconds at a width, tiled `columns` to a row, as one JPEG. */
  thumbnails(path: string, sheet: Sheet, out: string): Promise<void>;
  /** Encodes RGB frames at a rate into a video that carries the sound of another file. */
  encode(frames: AsyncIterable<Raster>, fps: number, sound: string, out: string): Promise<void>;
}
