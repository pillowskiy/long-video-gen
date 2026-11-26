import type { Micros } from '#money.ts';

import type { Description, Idea } from './description.ts';
import type { FailureKind, FilmEvent, Output, Until } from './events.ts';
import type { PaidStep, StepKey } from './steps.ts';

export type Stage =
  | { kind: 'empty' }
  | { kind: 'drafting'; idea: Idea; profile: string }
  | { kind: 'described'; profile: string; description: Description };

export type Run =
  | { kind: 'idle' }
  | { kind: 'running'; budget: Micros; until: Until | 'draft'; spentBefore: Micros }
  | { kind: 'halted'; reason: 'budget' | 'stopped'; needs: Micros };

/** The latest fact about a step; its price stays reserved while it is sending, submitted or unknown. */
export type StepFact =
  | { state: 'sending'; step: PaidStep; attempt: number; reserved: Micros; at: string }
  | { state: 'submitted'; step: PaidStep; attempt: number; reserved: Micros; requestId: string }
  | { state: 'unknown'; step: PaidStep; attempt: number; reserved: Micros; reason: string }
  | { state: 'made'; attempt: number; output: Output }
  | { state: 'failed'; attempt: number; kind: FailureKind; reason: string; at: string };

export type FilmState = {
  version: number;
  stage: Stage;
  run: Run;
  steps: Record<StepKey, StepFact>;
  spent: Micros;
};

export const initialState: FilmState = {
  version: 0,
  stage: { kind: 'empty' },
  run: { kind: 'idle' },
  steps: {},
  spent: 0,
};

function profileIn(state: FilmState): string {
  if (state.stage.kind === 'empty') throw new Error('a film has no profile before it starts');

  return state.stage.profile;
}

/** Applies one fact; it decides nothing, so replaying a history always gives the same film. */
export function evolve(state: FilmState, event: FilmEvent): FilmState {
  const next = { ...state, version: state.version + 1 };
  const record = (key: StepKey, fact: StepFact) => ({
    ...next,
    steps: { ...state.steps, [key]: fact },
  });
  const held = (key: StepKey) => {
    const fact = state.steps[key];
    return fact && 'step' in fact ? fact : undefined;
  };

  switch (event.type) {
    case 'film-started': {
      const { idea, profile, budget } = event.data;
      const run: Run = { kind: 'running', budget, until: 'draft', spentBefore: state.spent };
      return { ...next, stage: { kind: 'drafting', idea, profile }, run };
    }
    case 'drafted': {
      const { description } = event.data;
      return {
        ...next,
        stage: { kind: 'described', profile: profileIn(state), description },
        run: { kind: 'idle' },
      };
    }
    case 'revised': {
      const { description } = event.data;
      return { ...next, stage: { kind: 'described', profile: profileIn(state), description } };
    }
    case 'render-started': {
      const { budget, until } = event.data;
      return { ...next, run: { kind: 'running', budget, until, spentBefore: state.spent } };
    }
    case 'render-halted':
      return { ...next, run: { kind: 'halted', ...event.data } };
    case 'render-ended':
      return { ...next, run: { kind: 'idle' } };
    case 'step-sending': {
      const { step, attempt, reserved, at } = event.data;
      return record(step.key, { state: 'sending', step, attempt, reserved, at });
    }
    case 'step-submitted': {
      const { key, attempt, requestId } = event.data;
      const sending = held(key);
      if (!sending) return next;

      return record(key, {
        state: 'submitted',
        step: sending.step,
        attempt,
        reserved: sending.reserved,
        requestId,
      });
    }
    case 'step-unknown': {
      const { key, attempt, reason } = event.data;
      const sending = held(key);
      if (!sending) return next;

      return record(key, {
        state: 'unknown',
        step: sending.step,
        attempt,
        reserved: sending.reserved,
        reason,
      });
    }
    case 'step-made': {
      const { key, attempt, output, cost } = event.data;
      return { ...record(key, { state: 'made', attempt, output }), spent: state.spent + cost };
    }
    case 'step-failed': {
      const { key, attempt, kind, reason, cost, at } = event.data;
      return {
        ...record(key, { state: 'failed', attempt, kind, reason, at }),
        spent: state.spent + cost,
      };
    }
  }
}

/** Money held for requests that are sending, accepted or of unknown outcome. */
export const reservedIn = (state: FilmState): Micros =>
  Object.values(state.steps).reduce(
    (sum, fact) => sum + ('reserved' in fact ? fact.reserved : 0),
    0,
  );

export const isMade = (state: FilmState, key: StepKey) => state.steps[key]?.state === 'made';
