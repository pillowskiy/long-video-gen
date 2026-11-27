import type { Profile } from '#models/profile.ts';
import { thresholdDefaults } from '#models/thresholds.ts';

import type { FalVideoModel } from './fal-model.ts';
import { flux2Flash } from './models/flux-2-flash.ts';
import { flux2FlashEdit } from './models/flux-2-flash-edit.ts';
import { h3MaxExtend } from './models/h3-extend.ts';
import { h3ImageToVideo } from './models/h3-image-to-video.ts';
import { h3MaxReferenceToVideo } from './models/h3-max-reference-to-video.ts';
import { h3MaxTurboImageToVideo } from './models/h3-max-turbo-image-to-video.ts';
import { defaultWriter } from './models/writer.ts';

export type ProfileOptions = {
  /** Seconds of the clip before that a segment is shown as motion, when its model takes it; 0 shows none. */
  motion: number;
  /** The frame height every picture and clip is made at, in pixels. */
  height: number;
  /** The model that opens the film on its keyframe and remakes a part in place; the continuing one by default. */
  opening: FalVideoModel;
  /** A name of its own, for a profile its kind's name would not tell apart. */
  name: string;
};

export const profileDefaults: { motion: number } = {
  // H3 takes motion and sound references of 2 to 15 s; a little more than 2 keeps a frame's margin.
  motion: 2.1,
};

// About one retake in three parts, until real runs measure it.
const RETAKES = 0.33;

const pictures = { reference: flux2Flash, keyframe: flux2FlashEdit };

// Films are judged by the default thresholds, and no debug film is made unless the app asks for one.
const judged: Pick<Profile, 'thresholds' | 'debug'> = {
  thresholds: thresholdDefaults,
  debug: false,
};

const motionFor = (segment: FalVideoModel, { motion }: { motion: number }) =>
  segment.continues.motion ? motion : 0;

// A profile's name says what differs from its kind's defaults, so the person can tell two apart.
const nameOf = (
  base: string,
  segment: FalVideoModel,
  { motion, height }: { motion: number; height: number },
  tall: number,
) =>
  [
    base,
    ...(height === tall ? [] : [`${height}p`]),
    ...(segment.continues.motion && motion === 0 ? ['without-motion'] : []),
  ].join('-');

/**
 * A small real film at the lowest price, to try every step on the real endpoints: opened by H3 Max
 * reference-to-video, continued by H3 Max extend, at 480p, in parts of about 3 s, as long as the
 * person asks from three parts on. Each part outlasts the 2.1 s of motion the next one is shown,
 * which is also as short as reference-to-video takes a motion clip when it remakes a part in place.
 */
export const smokeProfile: Profile = {
  name: 'smoke',
  height: 480,
  least: 9,
  segment: 3,
  motion: motionFor(h3MaxExtend, profileDefaults),
  models: {
    writer: defaultWriter,
    ...pictures,
    opening: h3MaxReferenceToVideo,
    segment: h3MaxExtend,
  },
  retakes: RETAKES,
  ...judged,
};

/**
 * Compares a video model on short films, three segments of about 4 s, at 480p by default, where
 * H3 Max costs $0.05 a second and a motion clip about 2.6 times fewer tokens; 768p matches the films.
 */
export function evalProfile(
  segment: FalVideoModel,
  options: Partial<ProfileOptions> = {},
): Profile {
  const chosen = { ...profileDefaults, height: 480, ...options };
  // Official H3 makes 5 s at the least, so it is compared on its shortest segment.
  const aim = Math.max(4, segment.seconds.min);
  return {
    // The height is always named, so a film made before the default changed keeps its own profile.
    name: chosen.name ?? nameOf(`eval-${segment.name}`, segment, chosen, 0),
    height: chosen.height,
    least: 3 * aim,
    segment: aim,
    motion: motionFor(segment, chosen),
    models: { writer: defaultWriter, ...pictures, opening: chosen.opening ?? segment, segment },
    retakes: RETAKES,
    ...judged,
  };
}

/**
 * The finished films: 768p, 45 s at the least, segments near 10 s for fewer seams and motion clips.
 * H3 Max reference-to-video by default; a model that takes no motion continues from the last frame alone.
 */
export function filmProfile(
  segment: FalVideoModel = h3MaxReferenceToVideo,
  options: Partial<ProfileOptions> = {},
): Profile {
  const chosen = { ...profileDefaults, height: 768, ...options };
  const base = segment === h3MaxReferenceToVideo ? 'film' : `film-${segment.name}`;
  return {
    name: chosen.name ?? nameOf(base, segment, chosen, 768),
    height: chosen.height,
    least: 45,
    segment: 10,
    motion: motionFor(segment, chosen),
    models: { writer: defaultWriter, ...pictures, opening: chosen.opening ?? segment, segment },
    retakes: RETAKES,
    ...judged,
  };
}

/**
 * The profiles in the order they are offered. Those that continue by extend come first, the film
 * one the default: extend goes on with the same video, so its seams do not show. Those that redraw
 * each part from a frame show their seams; they stay so films made with them replay and evals compare.
 */
export const falProfiles: Profile[] = [
  // Extend is opened by reference-to-video, which also remakes a part in place.
  filmProfile(h3MaxExtend, { opening: h3MaxReferenceToVideo, name: 'film-extend' }),
  // The same film at 480p, at five eighths of the price, to see a story before paying for 768p.
  filmProfile(h3MaxExtend, {
    opening: h3MaxReferenceToVideo,
    height: 480,
    name: 'film-extend-480p',
  }),
  smokeProfile,
  evalProfile(h3MaxExtend, { opening: h3MaxReferenceToVideo }),
  filmProfile(),
  filmProfile(h3MaxReferenceToVideo, { motion: 0 }),
  filmProfile(h3MaxTurboImageToVideo),
  evalProfile(h3ImageToVideo),
  evalProfile(h3MaxReferenceToVideo),
  evalProfile(h3MaxReferenceToVideo, { height: 768 }),
  evalProfile(h3MaxTurboImageToVideo),
];
