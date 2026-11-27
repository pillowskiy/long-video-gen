import { LookFields } from '#features/description/components/ElementFields/index.ts';
import { replaceLook } from '#features/description/edits.ts';
import { CastStrip } from '#features/parts/components/CastStrip/index.ts';
import { PartChip } from '#features/parts/components/PartChip/index.ts';
import { PartPicture } from '#features/parts/components/PartPicture/index.ts';
import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';
import { cn } from '#shared/ui/cn.ts';

import { useDraftStrip } from '../../hooks/useDraftStrip.ts';
import { useDraft } from '../../providers/draft.ts';

/**
 * The look of the film: the cast and places, the opening frame beside them, and the style, mood
 * and camera as words to edit in place. Every part continues from these.
 */
export function LookSection() {
  const { draft, change, revision } = useDraft();
  const { references, sequence } = useDraftStrip();
  const { selected, select } = useSelectedPart();
  const opening = sequence[0];
  const toggle = (id: string) => select(id === selected ? undefined : id);

  return (
    <section className="flex flex-col gap-4">
      <header>
        <h2 className="text-caption font-semibold tracking-wide text-muted uppercase">The look</h2>
        <p className="mt-1 text-caption text-muted">
          Every part continues from the cast, the places and the opening frame, so they come first.
        </p>
      </header>

      <div className="-mx-1 -mt-1 flex scroll-px-1 items-start gap-4 overflow-x-auto p-1 [scrollbar-width:thin]">
        <CastStrip tiles={references} selected={selected} onSelect={toggle} />
        {opening && (
          <button
            type="button"
            aria-pressed={opening.id === selected}
            aria-label={`The opening frame: ${opening.caption}`}
            onClick={() => toggle(opening.id)}
            className={cn(
              'flex w-32 shrink-0 flex-col gap-1.5 rounded-control border p-1 transition-colors',
              opening.id === selected
                ? 'border-foreground/60 bg-surface'
                : 'border-transparent hover:bg-surface',
            )}
          >
            <PartPicture
              still={opening.still}
              status={opening.part?.status}
              aspect={draft.idea.aspect}
            />
            <span className="flex items-center gap-1.5 text-caption font-semibold">
              <PartChip label={opening.label} status={opening.part?.status} />
              Opening frame
            </span>
          </button>
        )}
      </div>

      <LookFields
        look={draft.bible.look}
        issues={revision.issues}
        onChange={(look) => change(replaceLook(draft, look))}
      />
    </section>
  );
}
