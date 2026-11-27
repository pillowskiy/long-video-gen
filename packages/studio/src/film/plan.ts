import { compileContinue } from '#chunking/continue.ts';
import { compileDraft } from '#chunking/draft.ts';
import type { Profile } from '#models/profile.ts';

import type { FilmState } from './state.ts';
import type { Plan } from './steps.ts';

/** The steps the film needs now: the writer while drafting, then what the running render aims for. */
export function planFor(state: FilmState, profile: Profile): Plan {
  const { stage, run } = state;
  if (stage.kind === 'empty') return { steps: [] };
  if (stage.kind === 'drafting') return compileDraft(stage.idea, profile, stage.take);

  const plan = compileContinue(stage.description, profile);
  const aimsAtKeyframes = run.kind === 'running' && run.until === 'keyframes';
  return aimsAtKeyframes ? lookOf(plan) : plan;
}

/** The look a render `until: 'keyframes'` draws, which every part continues from: the references and the opening keyframe. */
export const lookOf = ({ steps }: Plan): Plan => ({
  steps: steps.filter((step) => step.kind === 'reference' || step.kind === 'keyframe'),
});
