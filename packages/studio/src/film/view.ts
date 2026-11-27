import { compileContinue } from '#chunking/continue.ts';
import type { Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';

import type { Output, Quote } from './events.ts';
import { lookOf, planFor } from './plan.ts';
import { quote } from './quote.ts';
import { type FilmState, isMade, reservedIn, revisionOf, type Run, type Stage } from './state.ts';
import type { Step, StepKey } from './steps.ts';

export type PartStatus =
  'waiting' | 'ready' | 'sending' | 'submitted' | 'unknown' | 'made' | 'failed';

export type Part = {
  key: StepKey;
  kind: Step['kind'];
  of?: string;
  status: PartStatus;
  reason?: string;
  output?: Output;
};

/** What the person sees: the film's parts with their state, and the money around them. */
export type FilmView = {
  version: number;
  /** The description's version, which a revision names as the one it was made from. */
  revision: number;
  stage: Stage['kind'];
  run: Run;
  spent: Micros;
  reserved: Micros;
  quote: Quote;
  /** The look drawn before the film, the references and the opening keyframe: what drawing it still costs and what its drawings cost. */
  look: { certain: Micros; spent: Micros };
  parts: Part[];
};

export function view(state: FilmState, profile: Profile): FilmView {
  const plan =
    state.stage.kind === 'described'
      ? compileContinue(state.stage.description, profile)
      : planFor(state, profile);

  const parts = plan.steps.map((step): Part => {
    const fact = state.steps[step.key];
    const named = { key: step.key, kind: step.kind, ...('of' in step ? { of: step.of } : {}) };
    if (!fact) {
      const ready = step.inputs.every((key) => isMade(state, key));
      return { ...named, status: ready ? 'ready' : 'waiting' };
    }

    switch (fact.state) {
      case 'made':
        return { ...named, status: 'made', output: fact.output };
      case 'failed':
        return { ...named, status: 'failed', reason: `${fact.kind}: ${fact.reason}` };
      case 'unknown':
        return { ...named, status: 'unknown', reason: fact.reason };
      case 'resolved':
        return { ...named, status: 'ready' };
      default:
        return { ...named, status: fact.state };
    }
  });

  const look = lookOf(plan);
  const spent = look.steps.reduce((sum, step) => {
    const fact = state.steps[step.key];
    return sum + (fact?.state === 'made' ? fact.cost : 0);
  }, 0);

  return {
    version: state.version,
    revision: revisionOf(state),
    stage: state.stage.kind,
    run: state.run,
    spent: state.spent,
    reserved: reservedIn(state),
    quote: quote(plan, state, profile),
    look: { certain: quote(look, state, profile).certain, spent },
    parts,
  };
}
