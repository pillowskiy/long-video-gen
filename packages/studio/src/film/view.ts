import { compileContinue } from '#chunking/continue.ts';
import type { Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';

import type { Description } from './description.ts';
import type { Output, Quote } from './events.ts';
import { lookOf, planFor } from './plan.ts';
import { quote } from './quote.ts';
import { type FilmState, isMade, reservedIn, revisionOf, type Run, type Stage } from './state.ts';
import type { Plan, Step, StepKey } from './steps.ts';

export type PartStatus =
  'waiting' | 'ready' | 'sending' | 'submitted' | 'unknown' | 'made' | 'failed';

export type Part = {
  key: StepKey;
  kind: Step['kind'];
  of?: string;
  status: PartStatus;
  reason?: string;
  output?: Output;
  /** For a reference, the keyframe or a segment: the takes of it already made as the description stands. */
  takes?: number[];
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

/** The step that makes an element in a plan: its drawing, or the clip of a segment the film joins. */
function makerOf({ steps }: Plan, id: string): Step | undefined {
  const joined = new Set(steps.find((step) => step.kind === 'film')?.inputs);
  return steps.find((step) => {
    const drawn = step.kind === 'reference' || step.kind === 'keyframe';
    const clip = step.kind === 'segment' && joined.has(step.key);
    return (drawn || clip) && step.of === id;
  });
}

/**
 * The takes of each element already made as the description stands: each take up to the highest
 * any version of it selected, made when the plan with that take selected finds its step made.
 */
function takesMade(
  state: FilmState,
  { description, taken }: { description: Description; taken: Record<string, number> },
  plan: Plan,
  profile: Profile,
): Map<string, number[]> {
  const { bible, storyboard, takes } = description;
  const ids = [...bible.references, storyboard.opening, ...storyboard.segments].map(
    (element) => element.id,
  );

  return new Map(
    ids.map((id) => {
      const selected = takes[id] ?? 0;
      const highest = Math.max(selected, taken[id] ?? 0);
      const made = Array.from({ length: highest + 1 }, (_, take) => take).filter((take) => {
        const planned =
          take === selected
            ? plan
            : compileContinue({ ...description, takes: { ...takes, [id]: take } }, profile);
        const step = makerOf(planned, id);
        return step !== undefined && isMade(state, step.key);
      });
      return [id, made];
    }),
  );
}

export function view(state: FilmState, profile: Profile): FilmView {
  const { stage } = state;
  const plan =
    stage.kind === 'described'
      ? compileContinue(stage.description, profile)
      : planFor(state, profile);
  const made =
    stage.kind === 'described'
      ? takesMade(state, stage, plan, profile)
      : new Map<string, number[]>();

  const parts = plan.steps.map((step): Part => {
    const fact = state.steps[step.key];
    const of = 'of' in step ? step.of : undefined;
    const element =
      step.kind === 'reference' || step.kind === 'keyframe' || step.kind === 'segment';
    const takes = element && of !== undefined ? made.get(of) : undefined;
    const named = {
      key: step.key,
      kind: step.kind,
      ...(of === undefined ? {} : { of }),
      ...(takes === undefined ? {} : { takes }),
    };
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
