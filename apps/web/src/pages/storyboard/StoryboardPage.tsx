import { useNavigate } from 'react-router';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { RenderSteps } from '#features/render/components/RenderSteps/index.ts';
import { BeatEditor } from '#features/storyboard/components/BeatEditor/index.ts';
import { LookSection } from '#features/storyboard/components/LookSection/index.ts';
import { ReviewBar } from '#features/storyboard/components/ReviewBar/index.ts';
import { RevisionCard } from '#features/storyboard/components/RevisionCard/index.ts';
import { StoryboardStrip } from '#features/storyboard/components/StoryboardStrip/index.ts';
import { useDraft } from '#features/storyboard/providers/draft.ts';
import { DraftProvider } from '#features/storyboard/providers/DraftProvider.tsx';
import { Card, CardHeader } from '#shared/ui/Card/index.ts';

function MakeCard() {
  const navigate = useNavigate();
  const { film } = useFilmOnShow();
  const { dirty } = useDraft();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <CardHeader title="Make it" description="Two steps: the look, then the film." />
      <RenderSteps
        blocked={dirty ? 'Apply or discard your changes first.' : undefined}
        onStarted={() => navigate(`/films/${film.id}/film`)}
      />
    </Card>
  );
}

/** The storyboard: the look, then the parts, edited as one draft and priced before it applies. */
export function StoryboardPage() {
  return (
    <DraftProvider>
      <div className="grid gap-8 px-4 py-8 pb-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:px-10 lg:pb-10">
        <div className="flex min-w-0 flex-col gap-10">
          <LookSection />
          <StoryboardStrip />
        </div>
        <aside className="flex flex-col gap-4 self-start lg:sticky lg:top-6 lg:-mx-1 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:px-1 lg:pb-1">
          <BeatEditor />
          <RevisionCard />
          <MakeCard />
        </aside>
      </div>
      <ReviewBar />
    </DraftProvider>
  );
}
