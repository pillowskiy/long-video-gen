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

/** How closely a clip met the keyframes it was asked to start and end on, as SSIM from 0 to 1. */
export type Measures = { start: number; end: number };

export type Output =
  | { kind: 'text'; asset: Asset }
  | { kind: 'image'; asset: Asset }
  | { kind: 'clip'; asset: Asset; probe: Probe; measures: Measures }
  | { kind: 'film'; asset: Asset; probe: Probe; starts: number[] };

/** What a render aims for: the whole film, or only the references and keyframes, to check before motion. */
export type Until = 'film' | 'keyframes';

export type FailureKind = 'transient' | 'refused' | 'broken';

export type Quote = { certain: Micros; retakes: Micros; steps: StepKey[] };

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
