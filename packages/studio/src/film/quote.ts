import { compileContinue } from '#chunking/continue.ts';
import { add, type Model, type Price, totalOf } from '#models/models.ts';
import type { Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';

import type { Description } from './description.ts';
import type { Quote } from './events.ts';
import type { FilmState } from './state.ts';
import { isPaid, type PaidStep, type Plan } from './steps.ts';

/** The video model a segment was asked of: steps carry their model's name. */
const videoFor = (model: string, models: Profile['models']) =>
  model === models.opening.name ? models.opening : models.segment;

export const modelFor = (step: PaidStep, { models }: Profile): Model =>
  step.kind === 'segment' ? videoFor(step.model, models) : models[step.kind];

/** What a step pays for, by the price its model gives. */
export function priceOf(step: PaidStep, { models }: Profile): Price {
  switch (step.kind) {
    case 'writer':
      return models.writer.price(step.request);
    case 'reference':
      return models.reference.price(step.request);
    case 'keyframe':
      return models.keyframe.price(step.request);
    case 'segment':
      return videoFor(step.model, models).price(step.request);
  }
}

export const priceStep = (step: PaidStep, profile: Profile): Micros =>
  totalOf(priceOf(step, profile));

/**
 * What the plan still costs: the steps without an output that are not already paid for or held,
 * what that money pays for, and an allowance for retakes, stated as the profile's assumption
 * until real runs measure it.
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
    paysFor: missing.reduce<Price>((sum, step) => add(sum, priceOf(step, profile)), {}),
  };
}

/** A film of two segments of the length a profile aims for, each showing two references, as a writer might draft it. */
function sketchOf(profile: Profile): Description {
  const shows = ['one', 'two'];
  const segment = (id: string) => ({
    id,
    action: id,
    camera: id,
    sound: id,
    lines: [],
    shows,
    seconds: profile.segment,
  });
  return {
    idea: { text: 'a sketch', seconds: 2 * profile.segment, aspect: '16:9' },
    bible: {
      look: { style: 'a', mood: 'a', camera: 'a' },
      references: shows.map((id) => ({ id, name: id, description: id })),
    },
    storyboard: {
      opening: { id: 'k0', description: 'k0', shows },
      segments: [segment('s1'), segment('s2')],
    },
    takes: {},
  };
}

/**
 * What a second of film costs before the writer drafts it: a segment of the length the profile
 * aims for, continuing the one before as the film's plan makes it, priced by its model at 16:9.
 * The pictures and the writer are paid once per film, so they are not in it.
 */
export function quoteSecond(profile: Profile): Micros {
  const continuing = compileContinue(sketchOf(profile), profile)
    .steps.filter(isPaid)
    .find((step) => step.kind === 'segment' && step.of === 's2');
  if (!continuing) throw new Error('a sketch of two segments continues one');

  return Math.round(priceStep(continuing, profile) / profile.segment);
}
