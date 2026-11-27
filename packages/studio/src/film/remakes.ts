import { compileContinue } from '#chunking/continue.ts';
import type { Profile } from '#models/profile.ts';

import type { Description, Segment } from './description.ts';
import type { Plan, StepKey } from './steps.ts';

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

/** The earlier take of each segment that a plan makes only for the next segment to continue. */
function continuedOnly({ steps }: Plan): Map<string, StepKey> {
  const joined = new Set(steps.find((step) => step.kind === 'film')?.inputs);
  return new Map(
    steps.flatMap((step) =>
      step.kind === 'segment' && !joined.has(step.key) ? [[step.of, step.key] as const] : [],
    ),
  );
}

/**
 * A segment continues an earlier take only to keep what was made from it. A revision that makes
 * that take anew, by rewriting its part or anything before it, would make the part twice, so the
 * segment continues the selected take instead: the part is made once, with every part after it.
 * `kept` are the keys of the description before.
 */
export function toReleased(after: Description, kept: Set<StepKey>, profile: Profile): Description {
  const continued = continuedOnly(compileContinue(after, profile));
  const { segments } = after.storyboard;

  const released = segments.map((segment, index) => {
    const previous = segments[index - 1];
    const earlier = previous && continued.get(previous.id);
    const anew = earlier !== undefined && !kept.has(earlier);
    return anew ? { ...segment, continues: undefined } : segment;
  });

  const changed = released.some((segment, index) => segment !== segments[index]);
  if (!changed) return after;

  return { ...after, storyboard: { ...after.storyboard, segments: released } };
}
