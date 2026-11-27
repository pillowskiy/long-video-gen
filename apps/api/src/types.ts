// What the API takes and serves, as types alone: a client imports them without the server's code.

import type {
  Description,
  FilmView,
  Idea,
  Micros,
  Quote,
  RefusalKind,
  StepKey,
  Until,
} from '@long-video/studio';

export type { FilmSummary } from './films/summary.ts';

/** The body that starts a film: its idea, the profile by name, and what the writer may spend. */
export type NewFilm = { idea: Idea; profile: string; budget: Micros };

/** A film started; what it does next arrives on its stream. */
export type Started = { id: string };

/** What the person reads of a film, by request or as it changes. */
export type FilmBody = { id: string; description: Description | null; view: FilmView };

/** A description to price, applying nothing. */
export type QuoteBody = { description: Description };

/** What a description would make again, and its price. */
export type Priced = { affects: StepKey[]; quote: Quote };

/** A description to apply, with the description's version it was priced on. */
export type RevisionBody = { description: Description; expectedVersion: number };

/** A render within a budget, aiming at the whole film or only at its look. */
export type RenderBody = { budget: Micros; until: Until };

/** The writer's next take, within a budget, for a film whose draft did not come. */
export type RedraftBody = { budget: Micros };

/** Whether the provider charged a request whose outcome was unknown, as its bill says. */
export type ResolveBody = { charged: boolean };

/**
 * A profile as the person chooses it: its name, its picture and segment length, its shortest film,
 * what a second of film costs before the writer drafts it, how a part continues the one before
 * (extending its video, or opening on its last frame), and its models.
 */
export type ProfileCard = {
  name: string;
  height: number;
  segment: number;
  least: number;
  perSecond: Micros;
  continues: 'extend' | 'frame';
  models: { writer: string; reference: string; keyframe: string; opening: string; segment: string };
};

export type ErrorKind = RefusalKind | 'not-found' | 'internal';

/** What every failed request answers with; a stale revision also with its price now. */
export type ErrorBody = {
  error: { kind: ErrorKind; message: string; issues?: { path: string; message: string }[] };
  quote?: Quote;
};
