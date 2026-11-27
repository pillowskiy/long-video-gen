import type { Price } from '#models/models.ts';
import type { Micros } from '#money.ts';

import type { Description, Idea } from './description.ts';
import type { PaidStep, StepKey } from './steps.ts';

/** A file kept by assets, named by the hash of its content. */
export type Asset = { hash: string; mime: string; bytes: number };

export type Probe = {
  width: number;
  height: number;
  fps: number;
  frames: number;
  /** How long its sound lasts, in milliseconds; 0 when it has none. */
  sound: number;
};

/** Frames taken every `every` seconds, `width` × `height` each, tiled left to right `columns` to a row in one image. */
export type Thumbnails = {
  sprite: Asset;
  every: number;
  width: number;
  height: number;
  columns: number;
  count: number;
};

/** One measure of a seam or a part against its limit, and whether it stays within it. */
export type Check = { value: number; limit: number; ok: boolean };

/** How a seam looks and sounds, at the film's frame where the later segment starts. */
export type SeamVerdict = {
  frame: number;
  ok: boolean;
  checks: {
    camera: Check;
    subject: Check;
    snap: Check;
    pop: Check;
    sound: Check;
    level: Check;
    texture: Check;
    detail: Check;
  };
};

/**
 * How a part plays inside itself: the frames where it skips, the frames that repeat the one before
 * (a doubled cadence), how much its camera's speed swings, and how far its bed of sound (its
 * quietest frames) lies below the other parts', in dB.
 */
export type PartVerdict = {
  start: number;
  end: number;
  skips: number[];
  doubled: number[];
  swing: Check;
  silence: Check;
  ok: boolean;
};

export type Output =
  | { kind: 'text'; asset: Asset }
  | { kind: 'image'; asset: Asset }
  | { kind: 'clip'; asset: Asset; probe: Probe }
  | { kind: 'sound'; asset: Asset }
  | {
      kind: 'film';
      asset: Asset;
      probe: Probe;
      /** The film's frame where each segment starts. */
      starts: number[];
      /** A sheet of frames for a player's scrubber, so a preview needs no seeking. */
      thumbnails: Thumbnails;
    }
  | {
      kind: 'verdicts';
      /** The measures of every frame, as JSON. */
      measures: Asset;
      seams: SeamVerdict[];
      parts: PartVerdict[];
    }
  /** The film with a panel of its measures under it. */
  | { kind: 'debug'; asset: Asset };

/** What a render aims for: the whole film, or only the references and keyframes, to check before motion. */
export type Until = 'film' | 'keyframes';

export type FailureKind = 'transient' | 'refused' | 'broken';

/** A quote: what the missing steps cost, what that pays for, and an allowance for retakes. */
export type Quote = { certain: Micros; retakes: Micros; steps: StepKey[]; paysFor: Price };

type Failure = {
  key: StepKey;
  attempt: number;
  kind: FailureKind;
  reason: string;
  cost: Micros;
  at: string;
};

/** A fact of a film's history. It records what happened, never what was asked, and is never rewritten. */
export type FilmEvent =
  | { type: 'film-started'; data: { idea: Idea; profile: string; budget: Micros } }
  /** The writer starts again on the next take, so its step has a new key and a new seed. */
  | { type: 'redraft-started'; data: { budget: Micros; take: number } }
  | { type: 'drafted'; data: { description: Description } }
  | { type: 'revised'; data: { description: Description; affects: StepKey[]; quote: Quote } }
  | { type: 'render-started'; data: { budget: Micros; until: Until } }
  | { type: 'render-halted'; data: { reason: 'budget' | 'stopped'; needs: Micros } }
  | { type: 'render-ended'; data: { outcome: 'complete' | 'blocked' } }
  | {
      type: 'step-sending';
      data: { step: PaidStep; attempt: number; reserved: Micros; at: string };
    }
  | { type: 'step-submitted'; data: { key: StepKey; attempt: number; requestId: string } }
  | { type: 'step-made'; data: { key: StepKey; attempt: number; output: Output; cost: Micros } }
  | { type: 'step-failed'; data: Failure }
  | { type: 'step-unknown'; data: { key: StepKey; attempt: number; reason: string } }
  /** The person settles an unknown outcome: a charged request costs its reservation, another costs nothing. */
  | {
      type: 'step-resolved';
      data: { key: StepKey; attempt: number; charged: boolean; cost: Micros };
    };
