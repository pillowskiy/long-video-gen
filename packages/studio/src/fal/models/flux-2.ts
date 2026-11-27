import { z } from 'zod';

import type { Aspect } from '#film/description.ts';
import type { DrawRequest, Picture } from '#film/steps.ts';
import { fromUsd, type Micros } from '#money.ts';

import type { Answer } from '../fal-model.ts';

export type ImageSize = { width: number; height: number };

// FLUX 2 takes each side from 512 to 2048 pixels.
const SIDE = { min: 512, max: 2048 };

const SHAPES: Record<Aspect, { across: number; down: number }> = {
  '16:9': { across: 16, down: 9 },
  '9:16': { across: 9, down: 16 },
  '1:1': { across: 1, down: 1 },
};

// UNVERIFIED: that fal wants sides in multiples of 16; FLUX works on 16-pixel latent patches.
const toSide = (pixels: number) => Math.round(pixels / 16) * 16;

/**
 * The image size for a picture: the height is the frame's short side, as in a video's 768p, raised
 * to the smallest side FLUX takes, so a 480p keyframe is drawn at 512 and the video scales it down.
 */
export function sizeFor({ aspect, height }: Picture): ImageSize {
  const { across, down } = SHAPES[aspect];
  const short = Math.max(SIDE.min, height);
  const long = Math.min(SIDE.max, (short * Math.max(across, down)) / Math.min(across, down));

  return across >= down
    ? { width: toSide(long), height: toSide(short) }
    : { width: toSide(short), height: toSide(long) };
}

const PER_MEGAPIXEL = fromUsd(0.005);

// UNVERIFIED: that fal counts a megapixel as 1024 x 1024 and rounds up; its example bills 1024 x 1024 as 1 MP.
export const megapixelsOf = ({ width, height }: ImageSize) =>
  Math.ceil((width * height) / (1024 * 1024));

export const priceOfMegapixels = (megapixels: number): Micros => megapixels * PER_MEGAPIXEL;

/** The picture's prompt, with the given images named in order: "Image 1 is ...". */
export function promptFor({ subject, look, references }: DrawRequest): string {
  // UNVERIFIED: that FLUX 2 resolves "Image 1" to the first image as H3 does; BFL's guide refers to images by index.
  const named = references.map((reference, index) => `Image ${index + 1} is ${reference.name}.`);

  // A reference is one subject on its own: the film's mood and camera tell of its action and its
  // cast, which a place or an object would otherwise be drawn with.
  const alone = references.length === 0;
  if (alone) return [`${subject}. Pictured on its own.`, `Style: ${look.style}`].join('\n');

  return [
    ...named,
    subject,
    `Style: ${look.style}`,
    `Mood: ${look.mood}`,
    `Camera language: ${look.camera}`,
  ].join('\n');
}

const result = z.object({
  images: z.array(z.object({ url: z.string().min(1), content_type: z.string().nullish() })).min(1),
  has_nsfw_concepts: z.array(z.boolean()).optional(),
});

export function readImage(answer: unknown): Answer {
  const { images, has_nsfw_concepts: flagged } = result.parse(answer);
  const [image] = images;
  if (!image) throw new Error('fal answered with no image');

  // fal's safety checker cannot be turned off without approval, and it blacks out what it flags.
  const blacked = flagged?.[0] === true;
  if (blacked) {
    return {
      outcome: 'failed',
      kind: 'refused',
      reason: "fal's safety checker flagged the image and blacked it out",
    };
  }
  return {
    outcome: 'done',
    produced: { kind: 'file', source: { url: image.url }, mime: image.content_type ?? 'image/png' },
  };
}
