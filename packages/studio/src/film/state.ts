import type { Micros } from '#money.ts';

import type { Description, Idea } from './description.ts';
import type { FailureKind, FilmEvent, Output, Until } from './events.ts';
import type { PaidStep, StepKey } from './steps.ts';

export type Stage =
  | { kind: 'empty' }
  | { kind: 'drafting'; idea: Idea; profile: string; take: number }
  /**
   * `revision` counts the description's versions: 1 when drafted, one more with each revision;
   * `taken` is the highest take of each element any of them selected.
   */
  | {
      kind: 'described';
      profile: string;
      description: Description;
      revision: number;
      taken: Record<string, number>;
    };

export type Run =
  | { kind: 'idle' }
  | { kind: 'running'; budget: Micros; until: Until | 'draft'; spentBefore: Micros }
  | { kind: 'halted'; reason: 'budget' | 'stopped'; needs: Micros };

/** The run a step was last tried in and how many tries that run gave it, so retry limits count per run. */
type Tried = { attempt: number; run: number; tries: number };

/** The latest fact about a step; its price stays reserved while it is sending, submitted or unknown. */
export type StepFact =
  | ({ state: 'sending'; step: PaidStep; reserved: Micros; at: string } & Tried)
  | ({ state: 'submitted'; step: PaidStep; reserved: Micros; requestId: string } & Tried)
  | ({ state: 'unknown'; step: PaidStep; reserved: Micros; reason: string } & Tried)
  | { state: 'made'; attempt: number; output: Output; cost: Micros }
  | ({ state: 'failed'; kind: FailureKind; reason: string; at: string } & Tried)
  | ({ state: 'resolved'; charged: boolean } & Tried);

export type FilmState = {
  version: number;
  stage: Stage;
  run: Run;
  /** How many runs the film has started: its draft, its redrafts and its renders. */
  runs: number;
  steps: Record<StepKey, StepFact>;
  spent: Micros;
};

export const initialState: FilmState = {
  version: 0,
  stage: { kind: 'empty' },
  run: { kind: 'idle' },
  runs: 0,
  steps: {},
  spent: 0,
};

function profileIn(state: FilmState): string {
  if (state.stage.kind === 'empty') throw new Error('a film has no profile before it starts');

  return state.stage.profile;
}

/** The version of the description, 0 before it is drafted; renders and their facts leave it as it is. */
export const revisionOf = ({ stage }: FilmState) =>
  stage.kind === 'described' ? stage.revision : 0;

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
  const started = (run: Run): FilmState => ({ ...next, run, runs: state.runs + 1 });

  switch (event.type) {
    case 'film-started': {
      const { idea, profile, budget } = event.data;
      return {
        ...started({ kind: 'running', budget, until: 'draft', spentBefore: state.spent }),
        stage: { kind: 'drafting', idea, profile, take: 0 },
      };
    }
    case 'redraft-started': {
      const { stage } = state;
      if (stage.kind !== 'drafting') return next;

      const { budget, take } = event.data;
      return {
        ...started({ kind: 'running', budget, until: 'draft', spentBefore: state.spent }),
        stage: { ...stage, take },
      };
    }
    case 'drafted': {
      const { description } = event.data;
      const taken = description.takes;
      return {
        ...next,
        stage: { kind: 'described', profile: profileIn(state), description, revision: 1, taken },
        run: { kind: 'idle' },
      };
    }
    case 'revised': {
      const { description } = event.data;
      const revision = revisionOf(state) + 1;
      const before = state.stage.kind === 'described' ? state.stage.taken : {};
      const taken = { ...before };
      for (const [id, take] of Object.entries(description.takes)) {
        taken[id] = Math.max(before[id] ?? 0, take);
      }
      return {
        ...next,
        stage: { kind: 'described', profile: profileIn(state), description, revision, taken },
      };
    }
    case 'render-started': {
      const { budget, until } = event.data;
      return started({ kind: 'running', budget, until, spentBefore: state.spent });
    }
    case 'render-halted':
      return { ...next, run: { kind: 'halted', ...event.data } };
    case 'render-ended':
      return { ...next, run: { kind: 'idle' } };
    case 'step-sending': {
      const { step, attempt, reserved, at } = event.data;
      const before = state.steps[step.key];
      const sameRun = before !== undefined && 'run' in before && before.run === state.runs;
      const tries = sameRun ? before.tries + 1 : 1;
      return record(step.key, {
        state: 'sending',
        step,
        attempt,
        run: state.runs,
        tries,
        reserved,
        at,
      });
    }
    case 'step-submitted': {
      const { key, attempt, requestId } = event.data;
      const sending = held(key);
      if (!sending) return next;

      const { step, run, tries, reserved } = sending;
      return record(key, { state: 'submitted', step, attempt, run, tries, reserved, requestId });
    }
    case 'step-unknown': {
      const { key, attempt, reason } = event.data;
      const sending = held(key);
      if (!sending) return next;

      const { step, run, tries, reserved } = sending;
      return record(key, { state: 'unknown', step, attempt, run, tries, reserved, reason });
    }
    case 'step-resolved': {
      const { key, attempt, charged, cost } = event.data;
      const unknown = held(key);
      if (!unknown) return next;

      const { run, tries } = unknown;
      return {
        ...record(key, { state: 'resolved', attempt, run, tries, charged }),
        spent: state.spent + cost,
      };
    }
    case 'step-made': {
      const { key, attempt, output, cost } = event.data;
      return {
        ...record(key, { state: 'made', attempt, output, cost }),
        spent: state.spent + cost,
      };
    }
    case 'step-failed': {
      const { key, attempt, kind, reason, cost, at } = event.data;
      // A local step fails without a send before it: it was tried once, in this run.
      const { run, tries } = held(key) ?? { run: state.runs, tries: 1 };
      return {
        ...record(key, { state: 'failed', attempt, run, tries, kind, reason, at }),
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

/** Whether a flow has anything to do: a run going on, or a request sent and not settled yet. */
export const hasWork = (state: FilmState) =>
  state.run.kind === 'running' ||
  Object.values(state.steps).some((fact) => fact.state === 'sending' || fact.state === 'submitted');
