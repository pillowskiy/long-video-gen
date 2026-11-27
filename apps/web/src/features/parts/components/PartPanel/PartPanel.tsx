import { type ReactNode, useState } from 'react';

import { elementOf, takeOf } from '#features/description/edits.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { Avatar } from '#shared/ui/Avatar/index.ts';
import { SidePanel } from '#shared/ui/SidePanel/index.ts';

import { useFilmStrip } from '../../hooks/useFilmStrip.ts';
import { useSelectedPart } from '../../hooks/useSelectedPart.ts';
import { actionsFor, flagsOf, statusLooks } from '../../parts.ts';
import { ChangeDialog, type Proposal } from '../ChangeDialog/index.ts';
import { PartChip } from '../PartChip/index.ts';
import { PartPicture } from '../PartPicture/index.ts';
import { RemakeDialog } from '../RemakeDialog/index.ts';
import { ResolveQuestion } from '../ResolveQuestion/index.ts';
import { TroubleNote } from '../TroubleNote/index.ts';
import { PartActions } from './PartActions.tsx';
import { PartFlags } from './PartFlags.tsx';
import { PartTakes } from './PartTakes.tsx';
import { PartWords } from './PartWords.tsx';

/**
 * The part the person opened on the film screen: its picture or clip, what the composer flagged,
 * why it is stuck if it is, its takes, and the changes it allows, each priced before it applies.
 */
export function PartPanel({ preview }: { preview?: ReactNode }) {
  const { film, description } = useFilmOnShow();
  const { sequence, references, joined } = useFilmStrip();
  const { selected, select } = useSelectedPart();
  const [remaking, setRemaking] = useState<string>();
  const [proposal, setProposal] = useState<Proposal>();

  const tile = [...sequence, ...references].find((each) => each.id === selected);
  const element = selected ? elementOf(description, selected) : undefined;
  if (!selected || !tile?.part || !element) return null;

  const { part } = tile;
  const actions = actionsFor(part, { segments: description.storyboard.segments.length });
  const at = description.storyboard.segments.findIndex((segment) => segment.id === selected);
  const flags = flagsOf(joined?.parts[at]);
  const cast = references.map((each) => ({ id: each.id, name: each.label, image: each.poster }));
  const reference = tile.kind === 'reference';

  return (
    <SidePanel
      onClose={() => select(undefined)}
      title={
        <>
          {reference ? (
            <Avatar name={tile.label} image={tile.poster} size="sm" />
          ) : (
            <PartChip label={tile.label} status={part.status} />
          )}
          {reference && <span className="truncate">{tile.label}</span>}
          <span className="text-body font-medium text-muted">{statusLooks[part.status].label}</span>
        </>
      }
    >
      {(!reference && preview) || (
        <PartPicture
          still={tile.still}
          clip={tile.clip}
          status={part.status}
          aspect={reference ? '1:1' : description.idea.aspect}
          className={reference ? 'w-32' : 'w-48'}
        />
      )}
      <PartFlags flags={flags} />
      <TroubleNote part={part} />
      <PartWords element={element} cast={cast} />
      <PartTakes
        takes={part.takes ?? []}
        take={takeOf(description, selected)}
        onSelect={(take) => setProposal({ action: 'take', id: selected, take })}
      />
      {actions.includes('resolve') && (
        <ResolveQuestion filmId={film.id} part={part} label={tile.label} />
      )}
      <PartActions
        actions={actions}
        onRemake={() => setRemaking(selected)}
        onInsert={() => setProposal({ action: 'insert-after', id: selected })}
        onRemove={() => setProposal({ action: 'remove', id: selected })}
      />

      <RemakeDialog id={remaking} onClose={() => setRemaking(undefined)} />
      <ChangeDialog proposal={proposal} onClose={() => setProposal(undefined)} />
    </SidePanel>
  );
}
