import type { Description } from '#shared/api/contract.ts';

import { takeOf } from './edits.ts';
import { labelOf } from './sequence.ts';

/** What the person changed in one part of the description, named as the screens name it. */
export type Change = { id: string; label: string; what: 'edited' | 'added' | 'removed' | 'take' };

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

const partsOf = ({ bible, storyboard }: Description) => [
  ...bible.references,
  storyboard.opening,
  ...storyboard.segments,
];

/** The person's changes from the saved description to the draft: references, the opening, segments. */
export function changesBetween(saved: Description, draft: Description): Change[] {
  const changes: Change[] = [];
  if (!same(saved.bible.look, draft.bible.look)) {
    changes.push({ id: 'look', label: 'Look', what: 'edited' });
  }

  const before = new Map(partsOf(saved).map((part) => [part.id, part]));
  const after = new Map(partsOf(draft).map((part) => [part.id, part]));

  for (const [id, part] of after) {
    const earlier = before.get(id);
    const label = labelOf(draft, id);
    if (!earlier) changes.push({ id, label, what: 'added' });
    else if (!same(earlier, part)) changes.push({ id, label, what: 'edited' });
    else if (takeOf(saved, id) !== takeOf(draft, id)) {
      changes.push({ id, label: `${label} · take ${takeOf(draft, id) + 1}`, what: 'take' });
    }
  }

  for (const id of before.keys()) {
    if (!after.has(id)) changes.push({ id, label: labelOf(saved, id), what: 'removed' });
  }

  return changes;
}
