import type { Description, Keyframe, Segment } from '#shared/api/contract.ts';

/** One beat of the storyboard as the screens read it: the opening K0, then S1 S2 ... SN. */
export type Beat =
  | { kind: 'keyframe'; label: string; index: 0; keyframe: Keyframe }
  | { kind: 'segment'; label: string; index: number; segment: Segment };

export const OPENING_LABEL = 'K0';
export const segmentLabel = (index: number) => `S${index + 1}`;

export function toSequence({ storyboard }: Description): Beat[] {
  const opening: Beat = {
    kind: 'keyframe',
    label: OPENING_LABEL,
    index: 0,
    keyframe: storyboard.opening,
  };
  const segments = storyboard.segments.map((segment, index): Beat => ({
    kind: 'segment',
    label: segmentLabel(index),
    index,
    segment,
  }));
  return [opening, ...segments];
}

/** How the screens name a part of the description: K0, S3, or a reference by its name. */
export function labelOf({ bible, storyboard }: Description, id: string): string {
  if (storyboard.opening.id === id) return OPENING_LABEL;

  const segment = storyboard.segments.findIndex((each) => each.id === id);
  if (segment >= 0) return segmentLabel(segment);

  return bible.references.find((each) => each.id === id)?.name ?? id;
}
