import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import type { FilmView } from '#shared/api/contract.ts';
import { formatUsd } from '#shared/money.ts';
import { Card, CardHeader } from '#shared/ui/Card/index.ts';

import { stepsOf } from '../../steps.ts';
import { RenderSteps } from '../RenderSteps/index.ts';

function lineOf({ run, parts }: FilmView, finished: boolean): string {
  if (run.kind === 'running') {
    return run.until === 'keyframes'
      ? 'Drawing the look: the references and the opening frame.'
      : 'Making the film, one part after another.';
  }
  if (run.kind === 'halted' && run.reason === 'budget') {
    return `Halted: the next part needs ${formatUsd(run.needs)} more than the budget left.`;
  }
  if (run.kind === 'halted') return 'Stopped. Parts already sent are collected by the next render.';
  if (finished) return 'The film is made. Select a part or a seam to look at it closely.';

  const stuck = parts.some((part) => part.status === 'failed' || part.status === 'unknown');
  return stuck ? 'A part needs you before the film can be joined.' : 'Nothing is running.';
}

/** The inspector when nothing is selected: where the film stands, and its next step if any. */
export function FilmSummary() {
  const { film } = useFilmOnShow();
  const { view } = film;
  const { filmMade } = stepsOf(view);
  const running = view.run.kind === 'running';

  return (
    <Card className="flex flex-col gap-4 p-5">
      <CardHeader title="The film" description={lineOf(view, filmMade)} />
      {!running && !filmMade && <RenderSteps />}
    </Card>
  );
}
