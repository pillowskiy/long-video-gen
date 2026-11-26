import type { AnimateRequest, DrawRequest, Range, WriteRequest } from '#film/steps.ts';
import type { Micros } from '#money.ts';

type Named = { name: string; version: number };

/**
 * A model as the engine offers it: what it takes and what it costs. How it is called is the
 * engine's; its version is part of every key, so a changed model re-makes what it made.
 */
export type WriterModel = Named & { operation: 'write'; price(request: WriteRequest): Micros };

export type ImageModel = Named & {
  operation: 'draw';
  /** How many reference images it accepts. */
  references: number;
  price(request: DrawRequest): Micros;
};

export type VideoModel = Named & {
  operation: 'animate';
  /** The clip lengths it makes, in seconds. */
  seconds: Range;
  /** The frame heights it generates natively, in pixels; the model names them its own way. */
  heights: number[];
  references: number;
  /**
   * How it continues the clip before: whether it takes that clip as motion, whether it hears that
   * clip's sound on its own, and how many seconds of its source a clip repeats.
   */
  continues: { motion: boolean; sound: boolean; repeats: number };
  price(request: AnimateRequest): Micros;
};

export type Model = WriterModel | ImageModel | VideoModel;
