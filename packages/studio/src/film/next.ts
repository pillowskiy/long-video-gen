import type { Profile } from '#models/profile.ts';
import type { Options } from '#options.ts';

import type { FilmEvent } from './events.ts';
import { planFor } from './plan.ts';
import { priceStep } from './quote.ts';
import { type FilmState, isMade, reservedIn } from './state.ts';
import type { FilmStep, PaidStep } from './steps.ts';

export type Work =
  | { do: 'send'; step: PaidStep; attempt: number }
  | { do: 'poll'; step: PaidStep; attempt: number; requestId: string }
  | { do: 'make'; step: FilmStep };

/** The events to record, the work to do, and, when only a retry is pending, when it falls due. */
export type Next = { events: FilmEvent[]; work: Work[]; wake?: number };

/**
 * Every scheduling rule in one place: what is polled, what is sent within concurrency and budget,
 * when a transient failure is tried again, when a render halts or ends.
 */
export function next(state: FilmState, profile: Profile, options: Options, now: number): Next {
  const events: FilmEvent[] = [];
  const work: Work[] = [];
  const { retry } = options;

  // Requests already accepted are followed whatever the render is doing: their money is spent.
  for (const fact of Object.values(state.steps)) {
    if (fact.state === 'submitted') {
      work.push({ do: 'poll', step: fact.step, attempt: fact.attempt, requestId: fact.requestId });
    }
  }

  const { run } = state;
  if (run.kind !== 'running') return { events, work };

  const facts = Object.values(state.steps);
  let inFlight = facts.filter(
    (fact) => fact.state === 'sending' || fact.state === 'submitted',
  ).length;
  let committed = state.spent - run.spentBefore + reservedIn(state);
  let wake: number | undefined;
  const plan = planFor(state, profile);

  for (const step of plan.steps) {
    const fact = state.steps[step.key];
    const inputsMade = step.inputs.every((key) => isMade(state, key));
    if (!inputsMade) continue;

    if (step.kind === 'film') {
      if (!fact) work.push({ do: 'make', step });
      continue;
    }

    let attempt = 1;
    if (fact) {
      const retriable =
        fact.state === 'failed' && fact.kind === 'transient' && fact.attempt < retry.attempts;
      if (!retriable) continue;

      const backoff = Math.min(retry.backoff.max, retry.backoff.first * 2 ** (fact.attempt - 1));
      const due = Date.parse(fact.at) + backoff;
      if (due > now) {
        wake = Math.min(wake ?? due, due);
        continue;
      }
      attempt = fact.attempt + 1;
    }

    if (inFlight >= options.concurrency) continue;

    const price = priceStep(step, profile);
    const fits = committed + price <= run.budget;
    if (!fits) {
      events.push({
        type: 'render-halted',
        data: { reason: 'budget', needs: committed + price - run.budget },
      });
      return { events, work };
    }

    events.push({
      type: 'step-sending',
      data: { step, attempt, reserved: price, at: new Date(now).toISOString() },
    });
    work.push({ do: 'send', step, attempt });
    committed += price;
    inFlight += 1;
  }

  if (wake !== undefined) return { events, work, wake };

  // Nothing in flight, nothing to send, nothing to wait for: the render has gone as far as it can.
  const settled = events.length === 0 && work.length === 0 && inFlight === 0;
  if (settled) {
    const complete = plan.steps.every((step) => isMade(state, step.key));
    events.push({ type: 'render-ended', data: { outcome: complete ? 'complete' : 'blocked' } });
  }
  return { events, work };
}
