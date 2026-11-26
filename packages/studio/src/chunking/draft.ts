import type { Idea } from '#film/description.ts';
import { toStepKey } from '#film/keys.ts';
import type { PaidStep, Plan, WriteRequest } from '#film/steps.ts';
import { limitsFor, type Profile } from '#models/profile.ts';

/** Drafting is one step: the writer turns the idea into a description; each redraft is its next take. */
export function compileDraft(idea: Idea, profile: Profile, take: number): Plan {
  const { writer } = profile.models;
  const request: WriteRequest = {
    idea,
    segment: profile.segment,
    limits: limitsFor(profile).segment,
    least: profile.least,
  };
  const step: PaidStep = {
    kind: 'writer',
    key: toStepKey({
      model: { name: writer.name, version: writer.version },
      request,
      take,
      inputs: [],
    }),
    model: writer.name,
    request,
    inputs: [],
  };
  return { steps: [step] };
}
