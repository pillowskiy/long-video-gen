import type { Aspect } from '#shared/api/contract.ts';

/** The box of a picture in the film's frame. */
export const aspectClass: Record<Aspect, string> = {
  '16:9': 'aspect-video',
  '9:16': 'aspect-[9/16]',
  '1:1': 'aspect-square',
};
