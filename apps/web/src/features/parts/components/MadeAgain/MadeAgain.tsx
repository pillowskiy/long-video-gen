import { labelOf } from '#features/description/sequence.ts';
import { type Fate, fatesOf } from '#features/revisions/tail.ts';
import type { Description } from '#shared/api/contract.ts';
import { cn } from '#shared/ui/cn.ts';

const looks: Record<Fate['fate'], { word: string; chip: string }> = {
  kept: { word: 'kept', chip: 'bg-surface text-subtle' },
  remade: { word: 'remade', chip: 'bg-busy text-card' },
  added: { word: 'added', chip: 'bg-made text-card' },
  follows: { word: 'follows', chip: 'bg-busy-surface text-busy' },
};

/** "S4–S6" for a run of parts, "S4" for one. */
const runOf = (labels: string[]) =>
  labels.length > 1 ? `${labels[0]}–${labels.at(-1)}` : (labels[0] ?? '');

/**
 * The whole film after a change, part by part, so the person sees what a fix reaches: what is
 * kept, what is remade, what follows because each part continues the one before it, and the film
 * joined again for free.
 */
export function MadeAgain({ saved, draft }: { saved: Description; draft: Description }) {
  const { sequence, redrawn, joined } = fatesOf(saved, draft);
  const label = (id: string) => labelOf(draft, id);
  const named = (fate: Fate['fate']) =>
    sequence.filter((each) => each.fate === fate).map((each) => label(each.id));

  // A part remade while the one after it is kept ends on the frame that one opens on.
  const pinned = sequence.flatMap((each, index) => {
    const after = sequence[index + 1];
    return each.fate === 'remade' && after?.fate === 'kept' && index > 0
      ? [
          `${label(each.id)} ends on the frame ${label(after.id)} opens on, and that seam is judged again`,
        ]
      : [];
  });
  const kept = named('kept');
  const changed = [...named('remade'), ...named('added')];
  const follows = named('follows');
  const words = [
    redrawn.length > 0 && `${redrawn.map(label).join(', ')} drawn again`,
    kept.length > 0 && `${runOf(kept)} kept`,
    changed.length > 0 && `${changed.join(', ')} remade`,
    follows.length > 0 &&
      `${runOf(follows)} ${follows.length === 1 ? 'follows' : 'follow'}, because each part continues the one before`,
    joined && 'the film is joined again, free',
    ...pinned,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="The film after this change" className="flex flex-wrap items-end gap-1">
        {sequence.map((each) => (
          <li key={each.id} className="flex flex-col items-center gap-0.5">
            <span
              className={cn(
                'inline-flex h-5 items-center rounded-full px-1.5 font-mono text-[11px] font-semibold',
                looks[each.fate].chip,
              )}
            >
              {label(each.id)}
            </span>
            <span className="text-[10px] text-subtle">{looks[each.fate].word}</span>
          </li>
        ))}
        {joined && (
          <li className="flex flex-col items-center gap-0.5">
            <span className="inline-flex h-5 items-center rounded-full border border-dashed border-border-strong px-1.5 font-mono text-[11px] font-semibold text-muted">
              film
            </span>
            <span className="text-[10px] text-subtle">joined, free</span>
          </li>
        )}
      </ol>
      <p className="text-caption text-muted">
        {words.length > 0
          ? `${words.join('; ')}.`.replace(/^./, (first) => first.toUpperCase())
          : 'Nothing is made again if what the earlier take made is kept.'}{' '}
        {follows.length > 0 && 'A later part costs less to fix than an earlier one.'}
      </p>
    </div>
  );
}
