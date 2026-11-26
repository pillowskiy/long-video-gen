import type { Aspect } from '#film/description.ts';
import type { AnimateRequest, Picture } from '#film/steps.ts';
import type { Price } from '#models/models.ts';
import { fromUsd } from '#money.ts';

import { type FalVideoModel, urlOf } from '../fal-model.ts';
import { H3_HEIGHTS, promptFor, rateAt, readVideo, resolutionFor } from './h3.ts';

// fal bills the requested length by height, plus the reference tokens past the 4,096 a request includes.
const RATES = { 480: fromUsd(0.05), 768: fromUsd(0.08) };
const INCLUDED_TOKENS = 4_096;
const PER_TOKEN = fromUsd(0.02) / 1_000;

// The tokens one reference image adds, by its shape, from fal's pricing table.
const REFERENCE_TOKENS: Record<Aspect, number> = { '1:1': 1_024, '16:9': 1_824, '9:16': 1_824 };

const LONG_SIDE: Record<Aspect, number> = { '16:9': 16 / 9, '9:16': 16 / 9, '1:1': 1 };

// A first or end frame adds the output canvas, (width / 32) x (height / 32): 1,008 at 16:9 768p.
// UNVERIFIED: the canvas at 480p and in portrait, taken here as the height being the short side.
function frameTokens({ aspect, height }: Picture): number {
  const long = height * LONG_SIDE[aspect];
  return Math.floor(long / 32) * Math.floor(height / 32);
}

// fal's table counts a motion clip of 2 s as 12 canvases: 12,096 tokens at 16:9 768p, 4,680 at 480p.
// UNVERIFIED: that the count grows with the clip's length, six canvases a second.
const motionTokens = (seconds: number, picture: Picture) =>
  Math.ceil(seconds * 6) * frameTokens(picture);

// UNVERIFIED: about 80 tokens a second of reference sound, as given when the sound was added.
const soundTokens = (seconds: number) => Math.ceil(80 * seconds);

const extraOf = (tokens: number) => Math.max(0, tokens - INCLUDED_TOKENS) * PER_TOKEN;

/** The video's seconds and its frames and images; the motion is what its clip and sound add on top. */
function priceOf({ seconds, picture, references, motion, last }: AnimateRequest): Price {
  // References are drawn at the film's picture, so each adds the tokens of that shape.
  const images = references.length * REFERENCE_TOKENS[picture.aspect];
  const frames = (last ? 2 : 1) * frameTokens(picture);
  const moving = motion ? motionTokens(motion.seconds, picture) : 0;
  const heard = motion?.sound ? soundTokens(motion.seconds) : 0;
  const still = extraOf(frames + images);
  const video = Math.round(seconds * rateAt(RATES, picture)) + still;

  return motion ? { video, motion: extraOf(frames + images + moving + heard) - still } : { video };
}

/** fal's H3 Max reference-to-video: opens on a given frame, sees the clip before as motion, keeps identity from references. */
export const h3MaxReferenceToVideo: FalVideoModel = {
  name: 'h3-max-reference-to-video',
  version: 3,
  operation: 'animate',
  seconds: { min: 0.92, max: 15 },
  heights: H3_HEIGHTS,
  // fal takes nine; two are what the film profile recommends to keep the price near the included tokens.
  references: 2,
  frames: { first: true, last: true },
  continues: { motion: true, sound: true, repeats: 0 },
  endpoint: 'minimax/h3-max/reference-to-video',
  app: 'minimax/h3-max',

  price: priceOf,

  toInput: (request, files, seed) => {
    const references = request.references.map((reference) => urlOf(files, reference.image));
    const { motion } = request;
    return {
      prompt: promptFor(request),
      ...(request.first ? { image_url: urlOf(files, request.first) } : {}),
      ...(request.last ? { end_image_url: urlOf(files, request.last) } : {}),
      ...(references.length > 0 ? { reference_image_urls: references } : {}),
      ...(motion ? { reference_video_urls: [urlOf(files, motion.clip)] } : {}),
      ...(motion?.sound ? { reference_audio_urls: [urlOf(files, motion.sound)] } : {}),
      resolution: resolutionFor(request.picture),
      duration: request.seconds,
      seed,
      prompt_expansion_mode: 'disabled',
    };
  },

  read: readVideo,
};
