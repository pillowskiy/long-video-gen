import { Undo2 } from 'lucide-react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { RevisionQuote } from '#features/revisions/components/RevisionQuote/index.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { Card, CardHeader } from '#shared/ui/Card/index.ts';

import { useDraft } from '../../providers/draft.ts';

/** The draft's revision, priced as it is written, to apply or discard; nothing while unchanged. */
export function RevisionCard() {
  const { film } = useFilmOnShow();
  const { dirty, changes, discard, revision } = useDraft();
  if (!dirty) return null;

  return (
    <Card id="revision" className="flex scroll-mt-20 flex-col gap-4 p-5">
      <CardHeader
        title="Revision"
        description="Priced as you edit; nothing changes until you apply it."
        action={
          <Button variant="ghost" size="sm" onClick={discard}>
            <Undo2 />
            Discard
          </Button>
        }
      />
      <RevisionQuote
        revision={revision}
        changes={changes}
        now={film.view.quote}
        action="Apply revision"
      />
    </Card>
  );
}
