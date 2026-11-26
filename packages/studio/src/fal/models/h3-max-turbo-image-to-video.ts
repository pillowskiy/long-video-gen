import { fromUsd } from '#money.ts';

import { type FalVideoModel, urlOf } from '../fal-model.ts';
import { H3_HEIGHTS, promptFor, rateAt, readVideo, resolutionFor } from './h3.ts';

// The standard rates from 2026-11-16, after fal's launch discounts.
// UNVERIFIED: whether fal bills the requested length or the generated one, which runs up to 0.7 s longer.
const RATES = { 480: fromUsd(0.025), 768: fromUsd(0.04) };

/** fal's H3 Max Turbo image-to-video: the cheapest H3 that opens on a given frame. */
export const h3MaxTurboImageToVideo: FalVideoModel = {
  name: 'h3-max-turbo-image-to-video',
  version: 3,
  operation: 'animate',
  seconds: { min: 0.92, max: 15 },
  heights: H3_HEIGHTS,
  references: 0,
  frames: { first: true, last: true },
  continues: { motion: false, sound: false, repeats: 0 },
  endpoint: 'minimax/h3-max-turbo/image-to-video',
  app: 'minimax/h3-max-turbo',

  price: (request) => ({ video: Math.round(request.seconds * rateAt(RATES, request.picture)) }),

  toInput: (request, files, seed) => ({
    prompt: promptFor(request),
    image_url: urlOf(files, request.first),
    ...(request.last ? { end_image_url: urlOf(files, request.last) } : {}),
    resolution: resolutionFor(request.picture),
    duration: request.seconds,
    seed,
    prompt_expansion_mode: 'disabled',
  }),

  read: readVideo,
};
