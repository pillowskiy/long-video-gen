import { z } from 'zod';

import type { AnimateRequest, Picture } from '#film/steps.ts';
import type { Micros } from '#money.ts';

import type { Answer } from '../fal-model.ts';

/** The heights H3 generates natively; 1080P and 2K refine or upscale a 768P base. */
export const H3_HEIGHTS = [480, 768];

const RESOLUTIONS: Record<number, string> = { 480: '480P', 768: '768P' };

export function resolutionFor({ height }: Picture): string {
  const resolution = RESOLUTIONS[height];
  if (!resolution) throw new Error(`H3 makes ${H3_HEIGHTS.join(' or ')} px, not ${height}`);

  return resolution;
}

export function rateAt(rates: Record<number, Micros>, { height }: Picture): Micros {
  const rate = rates[height];
  if (rate === undefined) throw new Error(`H3 has no price at ${height} px`);

  return rate;
}

/**
 * The segment's prompt, with references named the way H3 expects: "Image 1 is ...", "Video 1 ...".
 * What is said comes last and alone, since H3 speaks the words that stand next to a quote.
 */
export function promptFor(request: AnimateRequest): string {
  const { references, motion } = request;
  const named = references.map((reference, index) => `Image ${index + 1} is ${reference.name}.`);
  // The model voices instructions that read like speech ("go on with its motion" was spoken aloud on a real
  // run), so the prompt only labels and describes, and says outright which words, if any, are spoken.
  const heard = motion?.sound ? ' Audio 1 is its sound.' : '';
  const continued = motion ? [`Video 1 is the moment just before this shot.${heard}`] : [];
  const keep =
    named.length > 0 ? ['Everyone and everything looks as in their reference images.'] : [];

  return [...named, ...continued, ...keep, ...happens(request)].join('\n');
}

/** A continuation's prompt: only what happens next, since the video it extends is no reference. */
export const continuationFor = (request: AnimateRequest) => happens(request).join('\n');

/** What happens in a segment, with what is said last and alone. */
function happens({ action, camera, sound, lines, look, cast = [] }: AnimateRequest): string[] {
  // "Name: words" reads as a line of dialogue and was spoken aloud, so the cast is one labelled line.
  const seen = cast.map(
    ({ name, description }) => `${name}, ${description.replace(/[.\s]+$/, '')}`,
  );
  const who = seen.length > 0 ? [`In the shot: ${seen.join('; ')}.`] : [];
  const spoken = lines.map((line) => `${line.speaker} says: "${line.text}"`);
  const dialogue =
    spoken.length > 0
      ? [`Dialogue, the only words spoken: ${spoken.join(' ')}`]
      : ['Dialogue: none; no one speaks.'];

  return [
    action,
    ...who,
    `Camera: ${camera}`,
    `Sound: ${sound}`,
    `Style: ${look.style}`,
    `Mood: ${look.mood}`,
    `Camera language: ${look.camera}`,
    ...dialogue,
  ];
}

const result = z.object({
  video: z.object({ url: z.string().min(1), content_type: z.string().nullish() }),
});

export function readVideo(answer: unknown): Answer {
  const { video } = result.parse(answer);

  return {
    outcome: 'done',
    produced: { kind: 'file', source: { url: video.url }, mime: video.content_type ?? 'video/mp4' },
  };
}
