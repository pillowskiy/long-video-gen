import { changesBetween } from '#features/description/changes.ts';
import { takeOf } from '#features/description/edits.ts';
import type { Description, Keyframe, Reference, Segment } from '#shared/api/contract.ts';

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

const segmentsOf = (description: Description) => description.storyboard.segments;

/** The take of the segment before that a segment continues: its own choice, or the one selected. */
function continuedTake(description: Description, id: string): number {
  const list = segmentsOf(description);
  const index = list.findIndex((each) => each.id === id);
  const previous = list[index - 1];
  return previous ? (list[index]?.continues?.take ?? takeOf(description, previous.id)) : 0;
}

/** The earlier take a segment's selected take ends on, when the segment after it continues that one. */
function endTake(description: Description, id: string): number | undefined {
  const list = segmentsOf(description);
  const next = list[list.findIndex((each) => each.id === id) + 1];
  const take = next ? continuedTake(description, next.id) : undefined;
  return take === takeOf(description, id) ? undefined : take;
}

/**
 * The parts a revision makes again, in film order, as ADR-0012 states them: each segment continues
 * the take of the one before it, so a change makes again every segment that continues a changed
 * one, and the joined film; a segment remade in place leaves the segment after it continuing its
 * earlier take, so the parts after it are kept. The quote's `affects` are step keys of the new
 * plan, which the current view cannot place, so this names the parts for the person until the
 * API names them; the quote stays the price. An earlier take, and what followed it, may still be
 * kept, and the quote says.
 */
export function madeAgain(saved: Description, draft: Description): string[] {
  const look = !same(saved.bible.look, draft.bible.look);
  const changed = <T extends Reference | Keyframe>(before: T | undefined, after: T) =>
    look || !before || !same(before, after) || takeOf(draft, after.id) > takeOf(saved, after.id);

  const references = draft.bible.references
    .filter((reference) =>
      changed(
        saved.bible.references.find((each) => each.id === reference.id),
        reference,
      ),
    )
    .map((reference) => reference.id);
  const shows = (shown: string[]) => shown.some((id) => references.includes(id));

  const { opening } = draft.storyboard;
  const segments = segmentsOf(draft);
  const redrawn = changed(saved.storyboard.opening, opening) || shows(opening.shows);

  const before = (description: Description, id: string) => {
    const list = segmentsOf(description);
    const index = list.findIndex((each) => each.id === id);
    return index === 0 ? description.storyboard.opening.id : list[index - 1]?.id;
  };
  // A segment's words, apart from the take it continues, which says where it opens, not what it is.
  const wordsOf = (segment: Segment | undefined) => segment && { ...segment, continues: undefined };

  // Whether a segment's step at a take is one the saved description already had.
  const kept = (id: string, take: number): boolean => {
    const now = segments.find((each) => each.id === id);
    const was = segmentsOf(saved).find((each) => each.id === id);
    const sameWords = was !== undefined && now !== undefined && same(wordsOf(was), wordsOf(now));
    return (
      !look &&
      sameWords &&
      !shows(now?.shows ?? []) &&
      take <= takeOf(saved, id) &&
      before(saved, id) === before(draft, id) &&
      opensAsBefore(id)
    );
  };
  const opensAsBefore = (id: string): boolean => {
    const previous = before(draft, id);
    if (previous === opening.id) return !redrawn;

    const take = continuedTake(draft, id);
    return previous !== undefined && take <= continuedTake(saved, id) && kept(previous, take);
  };

  const tail = segments
    .filter(
      (segment) =>
        !kept(segment.id, takeOf(draft, segment.id)) ||
        endTake(draft, segment.id) !== endTake(saved, segment.id),
    )
    .map((segment) => segment.id);
  const rejoined =
    tail.length > 0 ||
    !same(
      segments.map((each) => each.id),
      segmentsOf(saved).map((each) => each.id),
    );

  return [...references, ...(redrawn ? [opening.id] : []), ...tail, ...(rejoined ? ['film'] : [])];
}

/** What a revision does to one part of the film: keeps it, makes it again, or makes it to follow. */
export type Fate = { id: string; fate: 'kept' | 'remade' | 'follows' | 'added' };

/**
 * The whole film after a revision, part by part: the opening frame and every segment as kept,
 * remade (the change itself), following (made again only because it continues one that is), or
 * added; the references drawn again; and whether the film is joined again.
 */
export function fatesOf(saved: Description, draft: Description) {
  const again = new Set(madeAgain(saved, draft));
  const changed = new Map(changesBetween(saved, draft).map((change) => [change.id, change.what]));
  const { opening, segments } = draft.storyboard;

  const fate = (id: string): Fate['fate'] => {
    if (!again.has(id)) return 'kept';
    if (changed.get(id) === 'added') return 'added';
    return changed.has(id) || id === opening.id ? 'remade' : 'follows';
  };

  return {
    sequence: [opening.id, ...segments.map((segment) => segment.id)].map((id): Fate => ({
      id,
      fate: fate(id),
    })),
    redrawn: draft.bible.references
      .filter((reference) => again.has(reference.id))
      .map((reference) => reference.id),
    joined: again.has('film'),
  };
}
