import { compileContinue } from '#chunking/continue.ts';
import { limitsFor, type Profile } from '#models/profile.ts';
import type { Micros } from '#money.ts';

import { describe, type Description, type Idea } from './description.ts';
import type { FilmEvent, Until } from './events.ts';
import { planFor } from './plan.ts';
import { quote } from './quote.ts';
import { Refusal } from './refusal.ts';
import { toReleased } from './remakes.ts';
import { type FilmState, revisionOf } from './state.ts';
import type { StepKey } from './steps.ts';

export type Command =
  | { type: 'draft'; idea: Idea; profile: string; budget: Micros }
  | { type: 'redraft'; budget: Micros }
  | { type: 'revise'; description: Description; expectedVersion: number }
  | { type: 'render'; budget: Micros; until: Until }
  | { type: 'stop' }
  | { type: 'resolve'; key: StepKey; charged: boolean };

/** The person's commands; what the engine reports is recorded by a render, not decided here. */
export function decide(command: Command, state: FilmState, profile: Profile): FilmEvent[] {
  switch (command.type) {
    case 'draft': {
      if (state.stage.kind !== 'empty') throw new Refusal('started');

      const { idea, budget } = command;
      return [{ type: 'film-started', data: { idea, profile: command.profile, budget } }];
    }

    case 'redraft': {
      const { stage } = state;
      if (stage.kind !== 'drafting') throw new Refusal('not-drafting');

      // A writer still at work could draft the film after the next take has started.
      const writing = planFor(state, profile).steps.some((step) => {
        const fact = state.steps[step.key];
        return fact?.state === 'sending' || fact?.state === 'submitted';
      });
      if (state.run.kind === 'running' || writing) throw new Refusal('rendering');

      return [{ type: 'redraft-started', data: { budget: command.budget, take: stage.take + 1 } }];
    }

    case 'revise': {
      const { stage } = state;
      if (stage.kind !== 'described') throw new Refusal('not-described');

      const read = describe(limitsFor(profile)).safeParse(command.description);
      if (!read.success) throw new Refusal('invalid', read.error.issues);

      const before = new Set(
        compileContinue(stage.description, profile).steps.map((step) => step.key),
      );
      const description = toReleased(read.data, before, profile);
      const after = compileContinue(description, profile);

      // Stale only when the description changed since it was read; a render going on is not a change.
      const stale = command.expectedVersion !== revisionOf(state);
      if (stale) throw new Refusal('stale', [], quote(after, state, profile));

      const affects = after.steps.map((step) => step.key).filter((key) => !before.has(key));
      return [
        {
          type: 'revised',
          data: { description, affects, quote: quote(after, state, profile) },
        },
      ];
    }

    case 'render': {
      if (state.stage.kind !== 'described') throw new Refusal('not-described');
      if (state.run.kind === 'running') throw new Refusal('rendering');

      const { budget, until } = command;
      return [{ type: 'render-started', data: { budget, until } }];
    }

    case 'stop': {
      if (state.run.kind !== 'running') throw new Refusal('not-rendering');

      return [{ type: 'render-halted', data: { reason: 'stopped', needs: 0 } }];
    }

    case 'resolve': {
      const { key, charged } = command;
      const fact = state.steps[key];
      if (fact?.state !== 'unknown') throw new Refusal('not-unknown');

      const cost = charged ? fact.reserved : 0;
      return [{ type: 'step-resolved', data: { key, attempt: fact.attempt, charged, cost } }];
    }
  }
}
