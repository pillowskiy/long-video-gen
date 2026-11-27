import { useMemo, useState } from 'react';

import {
  KeyframeFields,
  ReferenceFields,
  SegmentFields,
} from '#features/description/components/ElementFields/index.ts';
import { elementOf, remakesOf, replaceElement, retake } from '#features/description/edits.ts';
import { labelOf } from '#features/description/sequence.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { RevisionQuote } from '#features/revisions/components/RevisionQuote/index.ts';
import { useWide } from '#shared/hooks/useWide.ts';
import { Dialog, DialogContent } from '#shared/ui/Dialog/index.ts';

import { useApplyChange } from '../../hooks/useApplyChange.ts';
import { useFilmStrip } from '../../hooks/useFilmStrip.ts';
import { MadeAgain } from '../MadeAgain/index.ts';
import { PartChip } from '../PartChip/index.ts';
import { QuickFixes } from './QuickFixes.tsx';
import { RemakeScope, type Scope } from './RemakeScope.tsx';

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

function RemakeContent({ id, onClose }: { id: string; onClose: () => void }) {
  const { film, description } = useFilmOnShow();
  const wide = useWide();
  const { references, sequence } = useFilmStrip();
  const [element, setElement] = useState(() => elementOf(description, id));

  const tile = [...sequence, ...references].find((each) => each.id === id);
  const tried = tile?.part?.status === 'made' || tile?.part?.status === 'failed';
  const changed = element !== undefined && !same(element, elementOf(description, id));
  const label = labelOf(description, id);
  const action = changed ? 'Remake with changes' : 'New take';

  // A new take of a segment with parts after it can be made alone or with them; a rewrite cannot,
  // since the take it would end on was made from other words.
  const segments = description.storyboard.segments;
  const next = segments[segments.findIndex((segment) => segment.id === id) + 1];
  const offersScope = element?.kind === 'segment' && next !== undefined && tried && !changed;
  const remakes = useMemo(
    () => (offersScope ? remakesOf(description, id) : undefined),
    [offersScope, description, id],
  );
  const [scope, setScope] = useState<Scope>('in-place');

  const draft = useMemo(() => {
    if (!element) return undefined;
    if (changed) return replaceElement(description, element);
    if (remakes) return scope === 'in-place' ? remakes.inPlace : remakes.withTail;
    return tried ? retake(description, id) : undefined;
  }, [description, element, changed, tried, id, remakes, scope]);
  const revision = useApplyChange(draft, `${action} of ${label}`, onClose);

  const cast = references.map((each) => ({ id: each.id, name: each.label, image: each.poster }));

  return (
    <DialogContent
      title={
        <span className="flex items-center gap-2">
          Remake
          {element?.kind === 'reference' ? (
            label
          ) : (
            <PartChip label={label} status={tile?.part?.status} />
          )}
        </span>
      }
      description={
        element?.kind === 'segment'
          ? 'Change what needs it, or nothing for a new take of the same request. A new take can be made alone, ending where the next part begins, or with every part after it.'
          : 'Change what needs it, or nothing for a new take of the same request. Every part continues from it, so the film after it is made again too.'
      }
      side={wide ? 'center' : 'bottom'}
      className="max-h-[88dvh] max-w-lg overflow-y-auto"
    >
      {element?.kind === 'segment' && (
        <>
          <QuickFixes
            onAdd={(text) =>
              setElement({
                ...element,
                segment: { ...element.segment, action: `${element.segment.action.trim()} ${text}` },
              })
            }
          />
          <SegmentFields
            compact
            segment={element.segment}
            cast={cast}
            path={element.path}
            issues={revision.issues}
            onChange={(segment) => setElement({ ...element, segment })}
          />
        </>
      )}
      {element?.kind === 'keyframe' && (
        <KeyframeFields
          keyframe={element.keyframe}
          cast={cast}
          path={element.path}
          issues={revision.issues}
          onChange={(keyframe) => setElement({ ...element, keyframe })}
        />
      )}
      {element?.kind === 'reference' && (
        <ReferenceFields
          reference={element.reference}
          path={element.path}
          issues={revision.issues}
          onChange={(reference) => setElement({ ...element, reference })}
        />
      )}

      {remakes && next && (
        <RemakeScope
          label={label}
          next={labelOf(description, next.id)}
          remakes={remakes}
          scope={scope}
          onScope={setScope}
        />
      )}
      {changed && next && element?.kind === 'segment' && (
        <p className="text-caption text-muted">
          A rewritten part ends differently, so every part after it is made again.
        </p>
      )}

      {draft ? (
        <>
          <MadeAgain saved={description} draft={draft} />
          <RevisionQuote revision={revision} now={film.view.quote} action={action} pinned />
        </>
      ) : (
        <p className="text-caption text-muted">
          This part has no take yet: change something to remake it.
        </p>
      )}
    </DialogContent>
  );
}

/**
 * Remakes one part: a new take of the same request when nothing is changed, or the part as the
 * person rewrites it. The price follows every keystroke and names the parts made again.
 */
export function RemakeDialog({ id, onClose }: { id: string | undefined; onClose: () => void }) {
  return (
    <Dialog
      open={id !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {id && <RemakeContent key={id} id={id} onClose={onClose} />}
    </Dialog>
  );
}
