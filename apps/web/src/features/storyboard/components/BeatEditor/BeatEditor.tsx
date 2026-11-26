import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  KeyframeFields,
  ReferenceFields,
  SegmentFields,
} from '#features/description/components/ElementFields/index.ts';
import {
  elementOf,
  insertAfter,
  removeSegment,
  replaceElement,
} from '#features/description/edits.ts';
import { labelOf } from '#features/description/sequence.ts';
import { PartChip } from '#features/parts/components/PartChip/index.ts';
import { RemakeDialog } from '#features/parts/components/RemakeDialog/index.ts';
import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';
import { Avatar } from '#shared/ui/Avatar/index.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { SidePanel } from '#shared/ui/SidePanel/index.ts';

import { useDraftStrip } from '../../hooks/useDraftStrip.ts';
import { useDraft } from '../../providers/draft.ts';

/**
 * The part opened on the storyboard, edited in the draft: a reference, the opening frame, or a
 * segment with its lines. A drawn reference or frame can also be redrawn at once, priced; a
 * segment can be followed by a new one, or go.
 */
export function BeatEditor() {
  const { draft, change, revision } = useDraft();
  const { references, sequence, cast } = useDraftStrip();
  const { selected, select } = useSelectedPart();
  const [redrawing, setRedrawing] = useState<string>();

  const element = selected ? elementOf(draft, selected) : undefined;
  if (!selected || !element) return null;

  const tile = [...references, ...sequence].find((each) => each.id === selected);
  const label = labelOf(draft, selected);
  const { segments } = draft.storyboard;
  const drawn = element.kind !== 'segment' && tile?.part?.status === 'made';

  const addAfter = () => {
    const segment = segments.find((each) => each.id === selected);
    const next = insertAfter(draft, selected, {
      action: '',
      camera: segment?.camera ?? '',
      sound: segment?.sound ?? '',
      lines: [],
      shows: segment?.shows ?? [],
      seconds: segment?.seconds ?? 5,
    });
    change(next);
    select(next.storyboard.segments[segments.findIndex((each) => each.id === selected) + 1]?.id);
  };

  return (
    <SidePanel
      onClose={() => select(undefined)}
      title={
        element.kind === 'reference' ? (
          <>
            <Avatar name={label} image={tile?.poster} size="sm" />
            {label}
          </>
        ) : (
          <>
            <PartChip label={label} status={tile?.part?.status} />
            {element.kind === 'keyframe' ? 'Opening frame' : 'Part'}
          </>
        )
      }
    >
      {element.kind === 'reference' && (
        <ReferenceFields
          reference={element.reference}
          path={element.path}
          issues={revision.issues}
          onChange={(reference) => change(replaceElement(draft, { ...element, reference }))}
        />
      )}
      {element.kind === 'keyframe' && (
        <KeyframeFields
          keyframe={element.keyframe}
          cast={cast}
          path={element.path}
          issues={revision.issues}
          onChange={(keyframe) => change(replaceElement(draft, { ...element, keyframe }))}
        />
      )}
      {element.kind === 'segment' && (
        <SegmentFields
          segment={element.segment}
          cast={cast}
          path={element.path}
          issues={revision.issues}
          onChange={(segment) => change(replaceElement(draft, { ...element, segment }))}
        />
      )}

      {drawn && (
        <Button size="sm" onClick={() => setRedrawing(selected)}>
          <RefreshCw />
          Redraw now, as a new take
        </Button>
      )}
      {element.kind === 'segment' && (
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
          <Button size="sm" onClick={addAfter}>
            <Plus />
            Add a part after
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="hover:text-failed"
            disabled={segments.length === 1}
            onClick={() => {
              change(removeSegment(draft, selected));
              select(undefined);
            }}
          >
            <Trash2 />
            Remove
          </Button>
        </div>
      )}

      <RemakeDialog id={redrawing} onClose={() => setRedrawing(undefined)} />
    </SidePanel>
  );
}
