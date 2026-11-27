import { useMemo, useState } from 'react';

import { SegmentFields } from '#features/description/components/ElementFields/index.ts';
import { insertAfter, removeSegment, selectTake } from '#features/description/edits.ts';
import { labelOf } from '#features/description/sequence.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { RevisionQuote } from '#features/revisions/components/RevisionQuote/index.ts';
import type { Description, Segment } from '#shared/api/contract.ts';
import { useWide } from '#shared/hooks/useWide.ts';
import { Dialog, DialogContent } from '#shared/ui/Dialog/index.ts';

import { useApplyChange } from '../../hooks/useApplyChange.ts';
import { useFilmStrip } from '../../hooks/useFilmStrip.ts';
import { MadeAgain } from '../MadeAgain/index.ts';
import { PartChip } from '../PartChip/index.ts';

/** A change to the film's sequence around one part: an earlier take, a new part after it, or none. */
export type Proposal =
  { action: 'take'; id: string; take: number } | { action: 'insert-after' | 'remove'; id: string };

const verbs = { take: 'Select take', 'insert-after': 'Insert after', remove: 'Remove' };

function explain(description: Description, proposal: Proposal): string {
  const { segments } = description.storyboard;
  const at = segments.findIndex((each) => each.id === proposal.id);
  const label = labelOf(description, proposal.id);
  const before = at > 0 ? labelOf(description, segments[at - 1]?.id ?? '') : 'K0';

  switch (proposal.action) {
    case 'take':
      return 'An earlier take costs nothing while what was made from it is kept. The price says what is missing.';
    case 'insert-after':
      return `A new part continues ${label}, and every part after it is made again to continue the new one.`;
    case 'remove':
      return at === segments.length - 1
        ? `The film ends with ${before} and is joined again.`
        : `The part after ${label} continues ${before} instead, so it and every part after it are made again.`;
  }
}

const blankAfter = (description: Description, id: string): Omit<Segment, 'id'> => {
  const segment = description.storyboard.segments.find((each) => each.id === id);
  return {
    action: '',
    camera: segment?.camera ?? '',
    sound: segment?.sound ?? '',
    lines: [],
    shows: segment?.shows ?? [],
    seconds: segment?.seconds ?? 5,
  };
};

function ChangeContent({ proposal, onClose }: { proposal: Proposal; onClose: () => void }) {
  const { film, description } = useFilmOnShow();
  const wide = useWide();
  const { references } = useFilmStrip();
  const [added, setAdded] = useState(() => blankAfter(description, proposal.id));

  const label = labelOf(description, proposal.id);
  const verb =
    proposal.action === 'take' ? `${verbs.take} ${proposal.take + 1} of` : verbs[proposal.action];
  const described = added.action.trim() !== '';

  const draft = useMemo(() => {
    switch (proposal.action) {
      case 'take':
        return selectTake(description, proposal.id, proposal.take);
      case 'remove':
        return removeSegment(description, proposal.id);
      case 'insert-after':
        return described ? insertAfter(description, proposal.id, added) : undefined;
    }
  }, [description, proposal, added, described]);
  const revision = useApplyChange(draft, `${verb} ${label}`, onClose);

  const at = description.storyboard.segments.findIndex((each) => each.id === proposal.id);
  const cast = references.map((each) => ({ id: each.id, name: each.label, image: each.poster }));

  return (
    <DialogContent
      title={
        <span className="flex items-center gap-2">
          {verb}
          <PartChip label={label} status="made" />
        </span>
      }
      description={explain(description, proposal)}
      side={wide ? 'center' : 'bottom'}
      className="max-h-[88dvh] max-w-lg overflow-y-auto"
    >
      {proposal.action === 'insert-after' && (
        <SegmentFields
          segment={{ id: 'new', ...added }}
          cast={cast}
          path={`storyboard.segments.${at + 1}`}
          issues={revision.issues}
          onChange={({ action, camera, sound, lines, shows, seconds }) =>
            setAdded({ action, camera, sound, lines, shows, seconds })
          }
        />
      )}
      {draft && <MadeAgain saved={description} draft={draft} />}
      <RevisionQuote
        revision={revision}
        now={film.view.quote}
        action={verbs[proposal.action]}
        pinned
      />
    </DialogContent>
  );
}

/** Prices a change to the sequence as a whole new description, then applies it on the person's word. */
export function ChangeDialog({
  proposal,
  onClose,
}: {
  proposal: Proposal | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={proposal !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {proposal && (
        <ChangeContent
          key={`${proposal.action}-${proposal.id}-${'take' in proposal ? proposal.take : ''}`}
          proposal={proposal}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
