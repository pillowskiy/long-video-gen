import { fromUsd } from '#money.ts';

import { type FalVideoModel, urlOf } from '../fal-model.ts';
import { H3_HEIGHTS, promptFor, rateAt, readVideo, resolutionFor } from './h3.ts';

// fal bills by the second at the resolution asked for; left unset it renders 2K at $0.13.
const RATES = { 480: fromUsd(0.05), 768: fromUsd(0.06) };

// The endpoint takes whole seconds only, so a clip is never shorter than asked; the composer keeps it whole.
const durationOf = (seconds: number) => Math.ceil(seconds);

/** MiniMax H3 image-to-video: the official model, opening on a given frame. */
export const h3ImageToVideo: FalVideoModel = {
  name: 'h3-image-to-video',
  version: 3,
  operation: 'animate',
  seconds: { min: 5, max: 15 },
  heights: H3_HEIGHTS,
  references: 0,
  frames: { first: true, last: true },
  continues: { motion: false, sound: false, repeats: 0 },
  endpoint: 'minimax/h3/image-to-video',
  app: 'minimax/h3',

  price: (request) => ({ video: durationOf(request.seconds) * rateAt(RATES, request.picture) }),

  toInput: (request, files, seed) => ({
    prompt: promptFor(request),
    image_url: urlOf(files, request.first),
    ...(request.last ? { end_image_url: urlOf(files, request.last) } : {}),
    resolution: resolutionFor(request.picture),
    duration: durationOf(request.seconds),
    seed,
    prompt_expansion_mode: 'disabled',
  }),

  read: readVideo,
};
