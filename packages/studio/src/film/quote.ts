import type { Model } from '#models/models.ts';
import type { Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';

import type { Quote } from './events.ts';
import type { FilmState } from './state.ts';
import { isPaid, type PaidStep, type Plan } from './steps.ts';

export const modelFor = (step: PaidStep, { models }: Profile): Model => models[step.kind];

export function priceStep(step: PaidStep, { models }: Profile): Micros {
  switch (step.kind) {
    case 'writer':
      return models.writer.price(step.request);
    case 'reference':
      return models.reference.price(step.request);
    case 'keyframe':
      return models.keyframe.price(step.request);
    case 'segment':
      return models.segment.price(step.request);
  }
}

/**
 * What the plan still costs: the steps without an output that are not already paid for or held,
 * and an allowance for retakes, stated as the profile's assumption until real runs measure it.
 */
export function quote(plan: Plan, state: FilmState, profile: Profile): Quote {
  const missing = plan.steps.filter(isPaid).filter((step) => {
    const fact = state.steps[step.key];
    return !fact || fact.state === 'failed' || fact.state === 'resolved';
  });

  const price = (steps: PaidStep[]) =>
    steps.reduce((sum, step) => sum + priceStep(step, profile), 0);
  const segments = missing.filter((step) => step.kind === 'segment');

  return {
    certain: price(missing),
    retakes: Math.round(price(segments) * profile.retakes),
    steps: missing.map((step) => step.key),
  };
}
