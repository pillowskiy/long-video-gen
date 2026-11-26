import type { Limits } from '#film/description.ts';

import type { ImageModel, VideoModel, WriterModel } from './models.ts';
import type { Thresholds } from './thresholds.ts';

/** What a film is made with: one testable configuration of models and the settings they recommend. */
export type Profile = {
  name: string;
  /** The frame height every picture and clip is made at, in pixels; the video model must offer it. */
  height: number;
  /** The shortest film the writer may plan, in seconds. */
  least: number;
  /** The segment length the writer aims for, in seconds. */
  segment: number;
  /** Seconds of the clip before that a segment is shown as motion; 0 shows none. */
  motion: number;
  models: {
    writer: WriterModel;
    reference: ImageModel;
    keyframe: ImageModel;
    /** The model a segment is made with from a frame: the first segment, and a part remade in place. */
    opening: VideoModel;
    /** The model every later segment continues the one before with. */
    segment: VideoModel;
  };
  /** The share of the segments' price a quote sets aside for retakes, until real runs measure it. */
  retakes: number;
  /** How a film's seams and parts are judged; changed, every film is judged again without joining it. */
  thresholds: Thresholds;
  /** Whether a film is also made as a debug film, and how many pixels wide. */
  debug: false | { width: number };
};

export function limitsFor(profile: Profile): Limits {
  const { opening, segment } = profile.models;
  // The motion a segment is shown is cut from the segment before, so that one must last as long.
  const min = Math.max(opening.seconds.min, segment.seconds.min, profile.motion);
  return {
    least: profile.least,
    segment: { min, max: Math.min(opening.seconds.max, segment.seconds.max) },
  };
}

/** What makes a profile unusable, found when it is chosen rather than in the middle of a render. */
export function checkProfile(profile: Profile): string[] {
  const { opening, segment } = profile.models;
  const problems: string[] = [];

  const twins = opening !== segment && opening.name === segment.name;
  if (twins)
    problems.push(`two models are named ${opening.name}, and steps find their model by name`);

  for (const model of new Set([opening, segment])) {
    if (!model.heights.includes(profile.height)) {
      problems.push(
        `${model.name} makes ${model.heights.join(', ')} px high, not ${profile.height}`,
      );
    }
  }

  const { min, max } = limitsFor(profile).segment;
  const aimFits = profile.segment >= min && profile.segment <= max;
  if (!aimFits)
    problems.push(`segments last ${min} to ${max} s, not the ${profile.segment} s aimed for`);

  const showsMotion = profile.motion > 0;
  if (showsMotion && !segment.continues.motion)
    problems.push(`${segment.name} takes no motion, so it cannot be shown ${profile.motion} s`);

  if (!opening.frames.first)
    problems.push(`${opening.name} opens on no frame, so it cannot open a film`);
  if (!opening.frames.last)
    problems.push(`${opening.name} cannot end on a frame, so no part can be remade in place`);
  const continuesFromMotion = !segment.frames.first;
  if (continuesFromMotion && !showsMotion)
    problems.push(
      `${segment.name} continues only the clip before, so the profile must show motion`,
    );
  const { repeats } = segment.continues;
  if (showsMotion && repeats > profile.motion)
    problems.push(
      `${segment.name} repeats ${repeats} s, more than the ${profile.motion} s of motion shown`,
    );

  return problems;
}
