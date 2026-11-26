// What the API serves, as the web reads it, in one place. The library's types come from it. The
// API's own types are copied, each marked, and the rest is what the web needs and the API does not
// send or declare yet, each marked MISSING with what the API should add.

import type {
  Asset,
  Description,
  FilmView as LibraryFilmView,
  Idea,
  Micros,
  Output,
  Part,
  PartVerdict,
  Probe,
  Quote,
  RefusalKind,
  Run,
  SeamVerdict,
  Stage,
  Thumbnails,
} from '@long-video/studio';

export type {
  Aspect,
  Asset,
  Check,
  Description,
  Idea,
  Keyframe,
  Line,
  Look,
  Measures,
  Micros,
  Output,
  Part,
  PartStatus,
  PartVerdict,
  Price,
  Probe,
  Purpose,
  Quote,
  Reference,
  Run,
  SeamVerdict,
  Segment,
  Stage,
  StepKey,
  Thumbnails,
  Until,
} from '@long-video/studio';

/** The film joined from its parts, with its thumbnails. */
export type FilmOutput = Extract<Output, { kind: 'film' }>;
/** The composer's measures of the joined film, and its verdicts on every seam and part. */
export type VerdictsOutput = Extract<Output, { kind: 'verdicts' }>;
/** The joined film again, with a panel of its measures under it. */
export type DebugOutput = Extract<Output, { kind: 'debug' }>;

/**
 * The joined film as the screens read it: its file, its timing and thumbnails, the composer's
 * verdicts and measures, and the debug film when one was made.
 */
export type JoinedFilm = {
  asset: Asset;
  probe: Probe;
  starts: number[];
  thumbnails: Thumbnails;
  seams: SeamVerdict[];
  parts: PartVerdict[];
  measures: Asset | undefined;
  debug: Asset | undefined;
};

/**
 * The one place the web reads the joined film from the view: the `film` part's film, the `judge`
 * part's measures and verdicts, and the `debug` part's film when the profile makes one. The two
 * follow the film as local steps of their own, so until they are made the film plays unjudged.
 */
export function joinedOf(parts: Part[]): JoinedFilm | undefined {
  const outputOf = (kind: Part['kind']) => parts.find((part) => part.kind === kind)?.output;
  const film = outputOf('film');
  if (film?.kind !== 'film') return undefined;

  const judged = outputOf('judge');
  const verdicts = judged?.kind === 'verdicts' ? judged : undefined;
  const debug = outputOf('debug');
  const { asset, probe, starts, thumbnails } = film;
  return {
    asset,
    probe,
    starts,
    thumbnails,
    seams: verdicts?.seams ?? [],
    parts: verdicts?.parts ?? [],
    measures: verdicts?.measures,
    debug: debug?.kind === 'debug' ? debug.asset : undefined,
  };
}

/**
 * MISSING: the first step of making a film on its own, drawing the references and the opening
 * frame (a render `until: 'keyframes'`): what it still costs and what it has cost. The API should
 * add `look` to the view; until it does, the step is offered without its price.
 */
export type LookMoney = { certain: Micros; spent: Micros };

export type FilmView = LibraryFilmView & { look?: LookMoney };

// COPIED from apps/api/src (films/routes.ts, films/summary.ts, profiles/routes.ts, http.ts). Importing
// `@long-video/api` brings its server code into this browser program, where it does not type-check
// (assets/files.ts hands Node's ReadableStream to the DOM's Response). The API should export these
// from a module free of server code, e.g. `@long-video/api/types`; then the copies become imports.

/** What the person reads of a film, by request or as it changes. */
export type FilmBody = { id: string; description: Description | null; view: FilmView };

/** A film as a list shows it, with the time it last changed. */
export type FilmSummary = {
  id: string;
  title: string;
  stage: Stage['kind'];
  run: Run;
  spent: Micros;
  version: number;
  updated: string;
};

/** A profile as the person chooses it: its name, its picture and segment length, and its models. */
type ApiProfileCard = {
  name: string;
  height: number;
  segment: number;
  models: { writer: string; reference: string; keyframe: string; segment: string };
};

/** What every failed request answers with. */
type ApiErrorBody = {
  error: {
    kind: RefusalKind | 'not-found' | 'internal';
    message: string;
    issues?: { path: string; message: string }[];
  };
};

/**
 * MISSING: the shortest film the profile plans (`Profile.least`), and a price per second of film so
 * a length can be priced before the writer drafts it. The API should add both to the card; until
 * it does, the shortest length is one part and no price is shown before the draft.
 */
export type ProfileCard = ApiProfileCard & { least?: number };

/**
 * MISSING from the type, not from the answer: a stale revision is refused with its price now. The
 * API's `ErrorBody` should declare `quote?: Quote`.
 */
export type ErrorBody = ApiErrorBody & { quote?: Quote };

/** MISSING: the body that starts a film; the API should export its request bodies' types. */
export type NewFilm = { idea: Idea; profile: string; budget: Micros };

// MISSING: the takes made of each element. The view names only the take in use, so the web offers
// every take below it as made; the API should list the takes each part has.
