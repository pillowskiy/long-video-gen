import type { FalImageModel } from '../fal-model.ts';
import { megapixelsOf, priceOfMegapixels, promptFor, readImage, sizeFor } from './flux-2.ts';

/** FLUX 2 Flash text-to-image: draws the bible's references from words alone. */
export const flux2Flash: FalImageModel = {
  name: 'flux-2-flash',
  version: 2,
  operation: 'draw',
  references: 0,
  endpoint: 'fal-ai/flux-2/flash',
  app: 'fal-ai/flux-2',

  price: (request) => ({ pictures: priceOfMegapixels(megapixelsOf(sizeFor(request.picture))) }),

  toInput: (request, _files, seed) => ({
    prompt: promptFor(request),
    image_size: sizeFor(request.picture),
    num_images: 1,
    output_format: 'png',
    seed,
    enable_prompt_expansion: false,
  }),

  read: readImage,
};
