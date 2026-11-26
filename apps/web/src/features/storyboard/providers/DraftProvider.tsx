import { type ReactNode, useState } from 'react';

import { changesBetween } from '#features/description/changes.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { useRevision } from '#features/revisions/hooks/useRevision.ts';
import type { Description } from '#shared/api/contract.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

import { DraftContext } from './draft.ts';

/** Holds the storyboard's draft for the page, so its board, editor and revision share one. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const { film, description: saved } = useFilmOnShow();
  const toast = useToast();
  const [edited, setEdited] = useState<Description>();

  const draft = edited ?? saved;
  const dirty = edited !== undefined && JSON.stringify(edited) !== JSON.stringify(saved);
  const revision = useRevision(film, dirty ? draft : undefined, (applied) => {
    setEdited(undefined);
    toast({
      title: 'Revision applied',
      description: `The film is at version ${applied.view.version}.`,
    });
  });

  const value = {
    saved,
    draft,
    dirty,
    changes: dirty ? changesBetween(saved, draft) : [],
    change: setEdited,
    discard: () => setEdited(undefined),
    revision,
  };

  return <DraftContext value={value}>{children}</DraftContext>;
}
