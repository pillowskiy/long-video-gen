import { type FalImageModel, urlOf } from '../fal-model.ts';
import { megapixelsOf, priceOfMegapixels, promptFor, readImage, sizeFor } from './flux-2.ts';

/** FLUX 2 Flash edit: draws a keyframe from the reference images it shows. */
export const flux2FlashEdit: FalImageModel = {
  name: 'flux-2-flash-edit',
  version: 1,
  operation: 'draw',
  // fal uses the first four images and ignores the rest.
  references: 4,
  endpoint: 'fal-ai/flux-2/flash/edit',
  app: 'fal-ai/flux-2',

  // fal bills each input as one megapixel, since it resizes inputs to 1 MP, plus the output.
  price: (request) => ({
    pictures: priceOfMegapixels(request.references.length + megapixelsOf(sizeFor(request.picture))),
  }),

  // UNVERIFIED: whether fal accepts an empty image_urls, for a keyframe that shows no reference.
  toInput: (request, files, seed) => ({
    prompt: promptFor(request),
    image_urls: request.references.map((reference) => urlOf(files, reference.image)),
    image_size: sizeFor(request.picture),
    num_images: 1,
    output_format: 'png',
    seed,
    enable_prompt_expansion: false,
  }),

  read: readImage,
};
