import { Filmstrip } from '#features/parts/components/Filmstrip/index.ts';
import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';

import { useDraftStrip } from '../../hooks/useDraftStrip.ts';
import { useDraft } from '../../providers/draft.ts';

/** The draft's storyboard as a filmstrip, the parts the person changed marked, one opened to edit. */
export function StoryboardStrip() {
  const { draft, changes, revision } = useDraft();
  const { sequence, references } = useDraftStrip();
  const { selected, select } = useSelectedPart();

  const seconds = draft.storyboard.segments.reduce((sum, segment) => sum + segment.seconds, 0);
  const images = new Map(references.map((tile) => [tile.id, tile.poster]));
  const problem = revision.issues.get('storyboard.segments');

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-caption font-semibold tracking-wide text-muted uppercase">
          Storyboard
        </h2>
        <p className="text-caption text-muted">
          {seconds} s in {draft.storyboard.segments.length} parts, each continuing the one before
        </p>
      </header>
      {problem && <p className="text-caption text-failed">{problem}</p>}
      <Filmstrip
        label="The storyboard, part by part"
        tiles={sequence}
        description={draft}
        images={images}
        edited={new Set(changes.map((change) => change.id))}
        selected={selected}
        onSelect={(id) => select(id === selected ? undefined : id)}
      />
    </section>
  );
}
