import type { Description, Keyframe, Look, Reference, Segment } from '#shared/api/contract.ts';

// Every change the screens offer gives a whole new description; the API prices and applies it.

/** The take a part shows; absent means the first. */
export const takeOf = ({ takes }: Description, id: string) => takes[id] ?? 0;

/** Selects a take of a part; the first is left out, as the description writes it. */
export function selectTake(description: Description, id: string, take: number): Description {
  const others = Object.entries(description.takes).filter(([taken]) => taken !== id);
  const takes = Object.fromEntries(take === 0 ? others : [...others, [id, take]]);
  return { ...description, takes };
}

/**
 * The next take of a part: the same request under a new key. The view does not list the takes
 * already made, so after an earlier take is selected the next one may be one that exists.
 */
export const retake = (description: Description, id: string) =>
  selectTake(description, id, takeOf(description, id) + 1);

/**
 * The two new takes of a segment, as descriptions to price: in place, the segment after it keeps
 * continuing the take it continues now, so only this part is made again and ends on the frame the
 * next one opens on; or with its tail, every segment after it continuing the new take. For the last
 * segment the two are the same. The library's `toRemakes` decides this; the web cannot run the
 * library, so it repeats it here, and a test holds the two together.
 */
export function remakesOf(
  description: Description,
  id: string,
): { inPlace: Description; withTail: Description } {
  const { storyboard } = description;
  const index = storyboard.segments.findIndex((segment) => segment.id === id);
  const selected = takeOf(description, id);
  const next = storyboard.segments[index + 1];
  const remade = (after: (segment: Segment) => Segment): Description => ({
    ...retake(description, id),
    storyboard: {
      ...storyboard,
      segments: storyboard.segments.map((segment) => (segment === next ? after(segment) : segment)),
    },
  });

  return {
    // A segment that already continues an earlier take keeps it: that is the frame it opens on.
    inPlace: remade((after) => ({ ...after, continues: after.continues ?? { take: selected } })),
    withTail: remade((after) => ({ ...after, continues: undefined })),
  };
}

export const replaceLook = (description: Description, look: Look): Description => ({
  ...description,
  bible: { ...description.bible, look },
});

export function replaceReference(description: Description, reference: Reference): Description {
  const references = description.bible.references.map((each) =>
    each.id === reference.id ? reference : each,
  );
  return { ...description, bible: { ...description.bible, references } };
}

export const replaceOpening = (description: Description, opening: Keyframe): Description => ({
  ...description,
  storyboard: { ...description.storyboard, opening },
});

export function replaceSegment(description: Description, segment: Segment): Description {
  const segments = description.storyboard.segments.map((each) =>
    each.id === segment.id ? segment : each,
  );
  return { ...description, storyboard: { ...description.storyboard, segments } };
}

/** A part of the description with where it sits, so the API's issues about it can find it. */
export type Element =
  | { kind: 'reference'; path: string; reference: Reference }
  | { kind: 'keyframe'; path: string; keyframe: Keyframe }
  | { kind: 'segment'; path: string; segment: Segment };

export function elementOf({ bible, storyboard }: Description, id: string): Element | undefined {
  if (storyboard.opening.id === id) {
    return { kind: 'keyframe', path: 'storyboard.opening', keyframe: storyboard.opening };
  }

  const references = bible.references.findIndex((each) => each.id === id);
  const reference = bible.references[references];
  if (reference) return { kind: 'reference', path: `bible.references.${references}`, reference };

  const segments = storyboard.segments.findIndex((each) => each.id === id);
  const segment = storyboard.segments[segments];
  if (segment) return { kind: 'segment', path: `storyboard.segments.${segments}`, segment };

  return undefined;
}

export function replaceElement(description: Description, element: Element): Description {
  switch (element.kind) {
    case 'reference':
      return replaceReference(description, element.reference);
    case 'keyframe':
      return replaceOpening(description, element.keyframe);
    case 'segment':
      return replaceSegment(description, element.segment);
  }
}

function freshSegmentId({ bible, storyboard }: Description): string {
  const used = new Set(
    [...bible.references, storyboard.opening, ...storyboard.segments].map((each) => each.id),
  );
  let number = storyboard.segments.length + 1;
  while (used.has(`s${number}`)) number += 1;

  return `s${number}`;
}

/** Inserts a segment after the given one; it continues that one, and what followed continues it. */
export function insertAfter(
  description: Description,
  segmentId: string,
  segment: Omit<Segment, 'id'>,
): Description {
  const { segments } = description.storyboard;
  const at = segments.findIndex((each) => each.id === segmentId);
  const inserted = { ...segment, id: freshSegmentId(description) };

  return {
    ...description,
    storyboard: { ...description.storyboard, segments: segments.toSpliced(at + 1, 0, inserted) },
  };
}

/** Removes a segment and its take; the segment after it then continues the one before it. */
export function removeSegment(description: Description, segmentId: string): Description {
  const segments = description.storyboard.segments.filter((each) => each.id !== segmentId);
  const takes = Object.fromEntries(
    Object.entries(description.takes).filter(([id]) => id !== segmentId),
  );

  return { ...description, storyboard: { ...description.storyboard, segments }, takes };
}
