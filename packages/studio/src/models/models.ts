import type { AnimateRequest, DrawRequest, Range, WriteRequest } from '#film/steps.ts';
import type { Micros } from '#money.ts';

type Named = { name: string; version: number };

/** What money pays for: the writer, the pictures (references and keyframes), seconds of video, and the motion a segment is shown. */
export type Purpose = 'writer' | 'pictures' | 'video' | 'motion';

/** A price by what it pays for, in integer micro-dollars; a purpose it does not pay for is absent. */
export type Price = Partial<Record<Purpose, Micros>>;

export const totalOf = (price: Price): Micros =>
  Object.values(price).reduce((sum, part) => sum + part, 0);

const PURPOSES: Purpose[] = ['writer', 'pictures', 'video', 'motion'];

/** Two prices together, purpose by purpose. */
export function add(price: Price, more: Price): Price {
  const sum: Price = {};
  for (const purpose of PURPOSES) {
    const paid = purpose in price || purpose in more;
    if (paid) sum[purpose] = (price[purpose] ?? 0) + (more[purpose] ?? 0);
  }
  return sum;
}

/**
 * A model as the engine offers it: what it takes and what it costs. How it is called is the
 * engine's; its version is part of every key, so a changed model re-makes what it made.
 */
export type WriterModel = Named & { operation: 'write'; price(request: WriteRequest): Price };

export type ImageModel = Named & {
  operation: 'draw';
  /** How many reference images it accepts. */
  references: number;
  price(request: DrawRequest): Price;
};

export type VideoModel = Named & {
  operation: 'animate';
  /** The clip lengths it makes, in seconds. */
  seconds: Range;
  /** The frame heights it generates natively, in pixels; the model names them its own way. */
  heights: number[];
  references: number;
  /** Whether it opens on a given frame, and whether it can end on one. */
  frames: { first: boolean; last: boolean };
  /**
   * How it continues the clip before: whether it takes that clip as motion, whether it hears that
   * clip's sound on its own, and how many seconds of its source a clip repeats.
   */
  continues: { motion: boolean; sound: boolean; repeats: number };
  price(request: AnimateRequest): Price;
};

export type Model = WriterModel | ImageModel | VideoModel;
