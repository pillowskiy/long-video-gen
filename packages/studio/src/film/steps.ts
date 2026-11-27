import type { Thresholds } from '#models/thresholds.ts';

import type { Aspect, Idea, Look } from './description.ts';

/** The hash of what a step is made from; see `toStepKey`. */
export type StepKey = string;

/** The frame a step asks for: the person's aspect, and a height in pixels that the profile's models offer. */
export type Picture = { aspect: Aspect; height: number };

export type Range = { min: number; max: number };

/** An image given to a model, named as the prompt refers to it, by the key of the step that drew it. */
export type ReferenceImage = { name: string; image: StepKey };

export type WriteRequest = { idea: Idea; segment: number; limits: Range; least: number };

export type DrawRequest = {
  subject: string;
  look: Look;
  references: ReferenceImage[];
  picture: Picture;
};

export type AnimateRequest = {
  action: string;
  camera: string;
  sound: string;
  /** What is said, each line by the name of the reference who says it. */
  lines: { speaker: string; text: string }[];
  look: Look;
  seconds: number;
  /** The frame the clip opens on, when its model opens on one. */
  first?: StepKey;
  /** The clip whose motion it continues, how many seconds long it is, and its sound on its own. */
  motion?: { clip: StepKey; seconds: number; sound?: StepKey };
  /** The frame the clip ends on, when the segment after it continues an earlier take. */
  last?: StepKey;
  references: ReferenceImage[];
  /** Who and what it shows, in words, for a model given no reference images. */
  cast?: { name: string; description: string }[];
  picture: Picture;
};

/** A clip's last frame, which the next segment opens on. */
export type FrameRequest = { clip: StepKey };

/** A clip's last seconds, picture and sound, which the next segment is shown as motion. */
export type TailRequest = { clip: StepKey; seconds: number };

/** A clip's last seconds of sound on its own, counted from where its sound ends, which the next segment hears. */
export type SoundRequest = { clip: StepKey; seconds: number };

/**
 * What the composer joins: the clips in film order, the seconds of the clip before that each one
 * repeats (as its model declares; 0 for a clip that opens on the frame the one before ended on),
 * at the film's picture.
 */
export type ComposeRequest = { clips: StepKey[]; repeats: number[]; picture: Picture };

/** How the joined film is measured and judged: the measure rule's version and the thresholds. */
export type JudgeRequest = { film: StepKey; rule: number; thresholds: Thresholds };

/** The film again with a panel of its measures under it, this many pixels wide. */
export type DebugRequest = { film: StepKey; judge: StepKey; rule: number; width: number };

type Made<Kind, Request> = {
  kind: Kind;
  key: StepKey;
  model: string;
  request: Request;
  inputs: StepKey[];
};

/** A paid step as history records it when it is sent: plain data, enough to poll and read it again. */
export type PaidStep =
  | Made<'writer', WriteRequest>
  | (Made<'reference', DrawRequest> & { of: string })
  | (Made<'keyframe', DrawRequest> & { of: string })
  | (Made<'segment', AnimateRequest> & { of: string });

type Cut<Kind, Request> = { kind: Kind; key: StepKey; request: Request; inputs: StepKey[] };

export type FrameStep = Cut<'frame', FrameRequest> & { of: string };
export type TailStep = Cut<'tail', TailRequest> & { of: string };
export type SoundStep = Cut<'sound', SoundRequest> & { of: string };
/** The film itself, joined from its clips. */
export type FilmStep = Cut<'film', ComposeRequest>;
/** The film's measures and the verdicts on its seams and parts. */
export type JudgeStep = Cut<'judge', JudgeRequest>;
export type DebugStep = Cut<'debug', DebugRequest>;

/** A step made locally from what its inputs made: it costs nothing and is never sent. */
export type LocalStep = FrameStep | TailStep | SoundStep | FilmStep | JudgeStep | DebugStep;

export type Step = PaidStep | LocalStep;

export type Plan = { steps: Step[] };

const LOCAL = new Set(['frame', 'tail', 'sound', 'film', 'judge', 'debug']);

export const isLocal = (step: Step): step is LocalStep => LOCAL.has(step.kind);

export const isPaid = (step: Step): step is PaidStep => !isLocal(step);
