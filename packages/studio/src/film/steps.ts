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
  look: Look;
  seconds: number;
  first: StepKey;
  last: StepKey;
  references: ReferenceImage[];
  picture: Picture;
};

/** What the composer joins: the clips in film order, at the film's picture. */
export type ComposeRequest = { clips: StepKey[]; picture: Picture };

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

/** The film itself, joined locally from its clips. */
export type FilmStep = { kind: 'film'; key: StepKey; request: ComposeRequest; inputs: StepKey[] };

export type Step = PaidStep | FilmStep;

export type Plan = { steps: Step[] };

export const isPaid = (step: Step): step is PaidStep => step.kind !== 'film';
