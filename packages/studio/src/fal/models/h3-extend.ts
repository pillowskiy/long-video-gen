import type { Micros } from '#money.ts';
import { fromUsd } from '#money.ts';

import { type FalVideoModel, urlOf } from '../fal-model.ts';
import { continuationFor, H3_HEIGHTS, rateAt, readVideo, resolutionFor } from './h3.ts';

// fal's extend returns a clip that opens with a repeat of this many seconds of its source's end.
const REPEAT = 1.625;

/**
 * fal's H3 extend, for continuing: it extends the clip before (the profile's motion clip) as one
 * video, so its light, sound and manner go on; the clip it returns opens with a repeat of that
 * clip's end, which the composer drops. It opens on no given frame and cannot end on one.
 */
function extend(name: string, app: string, rates: Record<number, Micros>): FalVideoModel {
  return {
    name,
    version: 1,
    operation: 'animate',
    seconds: { min: 0.71, max: 15 },
    heights: H3_HEIGHTS,
    references: 0,
    frames: { first: false, last: false },
    // Its sound goes on from the clip it extends, so it hears no sound apart.
    continues: { motion: true, sound: false, repeats: REPEAT },
    endpoint: `${app}/extend-video`,
    app,

    // fal bills the seconds of new footage asked for, at the resolution asked for.
    price: (request) => ({ video: Math.round(request.seconds * rateAt(rates, request.picture)) }),

    toInput: (request, files, seed) => ({
      prompt: continuationFor(request),
      video_url: urlOf(files, request.motion?.clip),
      duration: request.seconds,
      output: 'continuation',
      resolution: resolutionFor(request.picture),
      aspect_ratio: 'auto',
      enable_prompt_expansion: false,
      seed,
    }),

    read: readVideo,
  };
}

export const h3MaxExtend = extend('h3-max-extend', 'minimax/h3-max', {
  480: fromUsd(0.05),
  768: fromUsd(0.08),
});

export const h3MaxTurboExtend = extend('h3-max-turbo-extend', 'minimax/h3-max-turbo', {
  480: fromUsd(0.025),
  768: fromUsd(0.04),
});
