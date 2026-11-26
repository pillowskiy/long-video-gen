import type { Aspect } from '#film/description.ts';
import type { AnimateRequest, Picture } from '#film/steps.ts';
import { fromUsd, type Micros } from '#money.ts';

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

function priceOf({ seconds, picture, references }: AnimateRequest): Micros {
  // References are drawn at the film's picture, so each adds the tokens of that shape.
  const tokens = 2 * frameTokens(picture) + references.length * REFERENCE_TOKENS[picture.aspect];
  const extra = Math.max(0, tokens - INCLUDED_TOKENS);

  return Math.round(seconds * rateAt(RATES, picture)) + extra * PER_TOKEN;
}

/** fal's H3 Max reference-to-video: opens and ends exactly on given frames while references keep identity. */
export const h3MaxReferenceToVideo: FalVideoModel = {
  name: 'h3-max-reference-to-video',
  version: 1,
  operation: 'animate',
  seconds: { min: 0.92, max: 15 },
  heights: H3_HEIGHTS,
  // fal takes nine; two are what the film profile recommends to stay near the included tokens.
  references: 2,
  endpoint: 'minimax/h3-max/reference-to-video',

  price: priceOf,

  toInput: (request, files, seed) => {
    const references = request.references.map((reference) => urlOf(files, reference.image));
    return {
      prompt: promptFor(request),
      image_url: urlOf(files, request.first),
      end_image_url: urlOf(files, request.last),
      ...(references.length > 0 ? { reference_image_urls: references } : {}),
      resolution: resolutionFor(request.picture),
      duration: request.seconds,
      seed,
      prompt_expansion_mode: 'disabled',
    };
  },

  read: readVideo,
};
