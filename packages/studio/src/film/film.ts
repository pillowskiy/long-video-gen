import { compileContinue } from '#chunking/continue.ts';
import type { Profile } from '#models/profile.ts';
import type { Options } from '#options.ts';

import { type Command, decide } from './decide.ts';
import type { Description } from './description.ts';
import type { FilmEvent, Quote } from './events.ts';
import { type Next, next } from './next.ts';
import { planFor } from './plan.ts';
import { quote } from './quote.ts';
import { evolve, type FilmState, hasWork, initialState, revisionOf } from './state.ts';
import type { Plan, StepKey } from './steps.ts';
import { type FilmView, view } from './view.ts';

/** A revision before it is applied: the steps it makes again, their price, and the events that apply it. */
export type Revision = { affects: StepKey[]; quote: Quote; events: FilmEvent[] };

/**
 * A film as its history makes it. It never changes: applying an event gives a new film. It carries
 * the rules that decide what may happen to it and what must be made next; it does no I/O.
 */
export class Film {
  readonly state: FilmState;
  readonly profile: Profile;

  private constructor(state: FilmState, profile: Profile) {
    this.state = state;
    this.profile = profile;
  }

  static blank(profile: Profile): Film {
    return new Film(initialState, profile);
  }

  static replay(history: FilmEvent[], profile: Profile): Film {
    return new Film(history.reduce(evolve, initialState), profile);
  }

  get description(): Description {
    const { stage } = this.state;
    if (stage.kind !== 'described') throw new Error('the film has no description yet');

    return stage.description;
  }

  apply(event: FilmEvent): Film {
    return new Film(evolve(this.state, event), this.profile);
  }

  decide(command: Command): FilmEvent[] {
    return decide(command, this.state, this.profile);
  }

  next(now: number, options: Options): Next {
    return next(this.state, this.profile, options, now);
  }

  plan(): Plan {
    return planFor(this.state, this.profile);
  }

  /** What making the whole film still costs. */
  quote(): Quote {
    return quote(compileContinue(this.description, this.profile), this.state, this.profile);
  }

  /** A new version of the description, priced; `expectedVersion` is the description's version it was made from. */
  revise(description: Description, expectedVersion = revisionOf(this.state)): Revision {
    const events = this.decide({ type: 'revise', description, expectedVersion });
    const [revised] = events;
    if (revised?.type !== 'revised') throw new Error('a revision decides one revised event');

    return { affects: revised.data.affects, quote: revised.data.quote, events };
  }

  stop(): FilmEvent[] {
    return this.decide({ type: 'stop' });
  }

  /** Settles a request whose outcome is unknown, as the person found it on the provider's bill. */
  resolve(key: StepKey, charged: boolean): FilmEvent[] {
    return this.decide({ type: 'resolve', key, charged });
  }

  /** Whether a flow has anything to do: a run going on, or a request sent and not settled yet. */
  hasWork(): boolean {
    return hasWork(this.state);
  }

  view(): FilmView {
    return view(this.state, this.profile);
  }
}
