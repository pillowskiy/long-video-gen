import type { Limits } from '#film/description.ts';

import type { ImageModel, VideoModel, WriterModel } from './models.ts';

/** What a film is made with: one testable configuration of models and the settings they recommend. */
export type Profile = {
  name: string;
  /** The frame height every picture and clip is made at, in pixels; the video model must offer it. */
  height: number;
  /** The shortest film the writer may plan, in seconds. */
  least: number;
  /** The segment length the writer aims for, in seconds. */
  segment: number;
  models: { writer: WriterModel; reference: ImageModel; keyframe: ImageModel; segment: VideoModel };
  /** The share of the segments' price a quote sets aside for retakes, until real runs measure it. */
  retakes: number;
};

export const limitsFor = (profile: Profile): Limits => ({
  least: profile.least,
  segment: profile.models.segment.seconds,
});

/** What makes a profile unusable, found when it is chosen rather than in the middle of a render. */
export function checkProfile(profile: Profile): string[] {
  const { segment } = profile.models;
  const problems: string[] = [];

  if (!segment.heights.includes(profile.height)) {
    problems.push(
      `${segment.name} makes ${segment.heights.join(', ')} px high, not ${profile.height}`,
    );
  }
  const { min, max } = segment.seconds;
  const aimFits = profile.segment >= min && profile.segment <= max;
  if (!aimFits)
    problems.push(
      `${segment.name} makes ${min} to ${max} s, not the ${profile.segment} s aimed for`,
    );

  return problems;
}
