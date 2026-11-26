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
  models: { writer: WriterModel; reference: ImageModel; keyframe: ImageModel; segment: VideoModel };
  /** The share of the segments' price a quote sets aside for retakes, until real runs measure it. */
  retakes: number;
  /** How a film's seams and parts are judged; changed, every film is judged again without joining it. */
  thresholds: Thresholds;
  /** Whether a film is also made as a debug film, and how many pixels wide. */
  debug: false | { width: number };
};

export function limitsFor(profile: Profile): Limits {
  const { min, max } = profile.models.segment.seconds;
  // The motion a segment is shown is cut from the segment before, so that one must last as long.
  return { least: profile.least, segment: { min: Math.max(min, profile.motion), max } };
}

/** What makes a profile unusable, found when it is chosen rather than in the middle of a render. */
export function checkProfile(profile: Profile): string[] {
  const { segment } = profile.models;
  const problems: string[] = [];

  if (!segment.heights.includes(profile.height)) {
    problems.push(
      `${segment.name} makes ${segment.heights.join(', ')} px high, not ${profile.height}`,
    );
  }

  const { min, max } = limitsFor(profile).segment;
  const aimFits = profile.segment >= min && profile.segment <= max;
  if (!aimFits)
    problems.push(`segments last ${min} to ${max} s, not the ${profile.segment} s aimed for`);

  const showsMotion = profile.motion > 0;
  if (showsMotion && !segment.continues.motion)
    problems.push(`${segment.name} takes no motion, so it cannot be shown ${profile.motion} s`);

  return problems;
}
