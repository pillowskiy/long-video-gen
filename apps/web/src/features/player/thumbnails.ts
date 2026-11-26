import type { Thumbnails } from '#shared/api/contract.ts';

/** Where in the sprite the frame nearest a moment is: the offset of its tile, in pixels. */
export function tileAt({ every, width, height, columns, count }: Thumbnails, seconds: number) {
  const index = Math.min(count - 1, Math.max(0, Math.round(seconds / every)));
  return { x: (index % columns) * width, y: Math.floor(index / columns) * height };
}
