import type { Description, Segment } from './description.ts';

/**
 * The two ways to remake a segment, as the descriptions they lead to, so both can be priced:
 * in place, its next take ending on the frame the segment after it already opens on, so only this
 * part is made again; or with its tail, every segment after it continuing the new take.
 */
export function toRemakes(
  description: Description,
  id: string,
): { inPlace: Description; withTail: Description } {
  const { storyboard, takes } = description;
  const index = storyboard.segments.findIndex((segment) => segment.id === id);
  if (index < 0) throw new Error(`there is no segment ${id}`);

  const selected = takes[id] ?? 0;
  const next = storyboard.segments[index + 1];
  const remade = (after: (segment: Segment) => Segment): Description => ({
    ...description,
    storyboard: {
      ...storyboard,
      segments: storyboard.segments.map((segment) => (segment === next ? after(segment) : segment)),
    },
    takes: { ...takes, [id]: selected + 1 },
  });

  return {
    // A segment that already continues an earlier take keeps it: that is the frame it opens on.
    inPlace: remade((after) => ({ ...after, continues: after.continues ?? { take: selected } })),
    withTail: remade((after) => ({ ...after, continues: undefined })),
  };
}
