// What the API takes and serves, as the web reads it, in one place: the API's types from its
// server-free module, the library's from the library, and the few the web derives from them.

import type {
  Asset,
  Output,
  Part,
  PartVerdict,
  Probe,
  SeamVerdict,
  Thumbnails,
} from '@long-video/studio';

export type {
  ErrorBody,
  FilmBody,
  FilmSummary,
  NewFilm,
  Priced,
  ProfileCard,
  QuoteBody,
  RedraftBody,
  RenderBody,
  ResolveBody,
  RevisionBody,
  Started,
} from '@long-video/api/types';
export type {
  Aspect,
  Asset,
  Check,
  Description,
  FilmView,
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

// MISSING: the takes made of each element. The view names only the take in use, so the web offers
// every take below it as made; the API should list the takes each part has.
