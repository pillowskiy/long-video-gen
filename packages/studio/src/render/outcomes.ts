import type { Sent } from '#engine.ts';
import type { FailureKind, FilmEvent, Output } from '#film/events.ts';
import type { PaidStep, StepKey } from '#film/steps.ts';
import type { Micros } from '#money.ts';

import type { Reading } from './stages.ts';

const failed = (
  key: StepKey,
  attempt: number,
  kind: FailureKind,
  reason: string,
  cost: Micros,
  at: string,
): FilmEvent => ({
  type: 'step-failed',
  data: { key, attempt, kind, reason, cost, at },
});

/** What a POST came to, as facts: a refusal may still be charged, so it costs its reservation. */
export function recordSend(
  step: PaidStep,
  attempt: number,
  sent: Sent,
  price: Micros,
  at: string,
): FilmEvent[] {
  const { key } = step;
  switch (sent.outcome) {
    case 'accepted':
      return [{ type: 'step-submitted', data: { key, attempt, requestId: sent.requestId } }];
    case 'refused':
      return [failed(key, attempt, 'refused', sent.reason, price, at)];
    case 'unknown':
      return [{ type: 'step-unknown', data: { key, attempt, reason: sent.reason } }];
  }
}

/** A failure after acceptance: a transient one is not billed, a refused one may be. */
export function recordFailure(
  step: PaidStep,
  attempt: number,
  failure: { kind: 'transient' | 'refused'; reason: string },
  price: Micros,
  at: string,
): FilmEvent[] {
  const cost = failure.kind === 'refused' ? price : 0;
  return [failed(step.key, attempt, failure.kind, failure.reason, cost, at)];
}

/** Work we could not finish ourselves; it costs what was already paid for it, nothing if it was local. */
export function recordBroken(
  key: StepKey,
  attempt: number,
  reason: string,
  at: string,
  cost: Micros = 0,
): FilmEvent[] {
  return [failed(key, attempt, 'broken', reason, cost, at)];
}

export function recordMade(
  key: StepKey,
  attempt: number,
  output: Output,
  cost: Micros,
): FilmEvent[] {
  return [{ type: 'step-made', data: { key, attempt, output, cost } }];
}

/** A delivered result as facts: what it made, the draft it carries, or its refusal, which is still paid. */
export function recordReading(
  key: StepKey,
  attempt: number,
  reading: Reading,
  price: Micros,
  at: string,
): FilmEvent[] {
  if ('refused' in reading) return [failed(key, attempt, 'refused', reading.refused, price, at)];

  const made = recordMade(key, attempt, reading.made, price);
  if (!reading.drafted) return made;

  return [...made, { type: 'drafted', data: { description: reading.drafted } }];
}
