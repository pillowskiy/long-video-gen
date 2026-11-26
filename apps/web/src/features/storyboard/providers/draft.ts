import { createContext, useContext } from 'react';

import type { Change } from '#features/description/changes.ts';
import type { RevisionState } from '#features/revisions/hooks/useRevision.ts';
import type { Description } from '#shared/api/contract.ts';

/**
 * The storyboard the person is editing: the description as saved and the draft over it, what
 * changed, and its revision, priced as it is written and applied in one go.
 */
export type Draft = {
  saved: Description;
  draft: Description;
  dirty: boolean;
  changes: Change[];
  change: (draft: Description) => void;
  discard: () => void;
  revision: RevisionState;
};

export const DraftContext = createContext<Draft | null>(null);

export function useDraft(): Draft {
  const draft = useContext(DraftContext);
  if (!draft) throw new Error('useDraft is used outside a DraftProvider');

  return draft;
}
