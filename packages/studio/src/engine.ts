import type { PaidStep, StepKey } from '#film/steps.ts';
import type { Model } from '#models/models.ts';

/** Where a produced file can be read from. */
export type Source = { path: string } | { url: string } | { bytes: Uint8Array };

/** A step as it goes to the engine: its model, its seed, and the local files its inputs made. */
export type Dispatch = {
  step: PaidStep;
  model: Model;
  seed: number;
  files: Record<StepKey, string>;
};

/** What a POST came to. Only an accepted or a refused outcome is certain; anything else is unknown. */
export type Sent =
  | { outcome: 'accepted'; requestId: string }
  | { outcome: 'refused'; reason: string }
  | { outcome: 'unknown'; reason: string };

export type Produced =
  { kind: 'file'; source: Source; mime: string } | { kind: 'text'; text: string };

export type Checked =
  | { outcome: 'running' }
  | { outcome: 'done'; produced: Produced }
  | { outcome: 'failed'; kind: 'transient' | 'refused'; reason: string };

/** What generates: sends a step once, never retrying a POST, and reports on it by its request id. */
export interface Engine {
  send(dispatch: Dispatch): Promise<Sent>;
  check(step: PaidStep, model: Model, requestId: string): Promise<Checked>;
}
