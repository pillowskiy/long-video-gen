import type { Profile } from '#models/profile.ts';

import type { FalVideoModel } from './fal-model.ts';
import { flux2Flash } from './models/flux-2-flash.ts';
import { flux2FlashEdit } from './models/flux-2-flash-edit.ts';
import { h3ImageToVideo } from './models/h3-image-to-video.ts';
import { h3MaxReferenceToVideo } from './models/h3-max-reference-to-video.ts';
import { h3MaxTurboImageToVideo } from './models/h3-max-turbo-image-to-video.ts';
import { defaultWriter } from './models/writer.ts';

export type ProfileOptions = {
  /** Seconds of the clip before that a segment is shown as motion, when its model takes it. */
  motion: number;
};

export const profileDefaults: ProfileOptions = {
  // H3 refuses a motion clip under 2 s; a little more keeps the clip's sound, which ends early, past 2 s too.
  motion: 2.5,
};

// About one retake in three parts, until real runs measure it.
const RETAKES = 0.33;

const pictures = { reference: flux2Flash, keyframe: flux2FlashEdit };

const motionFor = (segment: FalVideoModel, { motion }: ProfileOptions) =>
  segment.continues.motion ? motion : 0;

/** The real endpoints end to end at the lowest price: two segments of about a second, from a fixture. */
export const smokeProfile: Profile = {
  name: 'smoke',
  height: 480,
  least: 2,
  segment: 1,
  motion: motionFor(h3MaxTurboImageToVideo, profileDefaults),
  models: { writer: defaultWriter, ...pictures, segment: h3MaxTurboImageToVideo },
  retakes: RETAKES,
};

/** Compares a video model on short films at the films' 768p: three segments of about 4 s. */
export function evalProfile(
  segment: FalVideoModel,
  options: Partial<ProfileOptions> = {},
): Profile {
  // Official H3 makes 5 s at the least, so it is compared on its shortest segment.
  const aim = Math.max(4, segment.seconds.min);
  return {
    name: `eval-${segment.name}`,
    height: 768,
    least: 3 * aim,
    segment: aim,
    motion: motionFor(segment, { ...profileDefaults, ...options }),
    models: { writer: defaultWriter, ...pictures, segment },
    retakes: RETAKES,
  };
}

/** The finished films: H3 Max reference-to-video at 768p, segments near 10 s, 45 s at the least. */
export const filmProfile: Profile = {
  name: 'film',
  height: 768,
  least: 45,
  segment: 10,
  motion: motionFor(h3MaxReferenceToVideo, profileDefaults),
  models: { writer: defaultWriter, ...pictures, segment: h3MaxReferenceToVideo },
  retakes: RETAKES,
};

export const falProfiles: Profile[] = [
  smokeProfile,
  evalProfile(h3ImageToVideo),
  evalProfile(h3MaxReferenceToVideo),
  filmProfile,
];
