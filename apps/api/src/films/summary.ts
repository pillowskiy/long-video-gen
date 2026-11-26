import type { Film, Micros, Run, Stage } from '@long-video/studio';

/** A film as a list shows it, computed from the film. */
export type Summary = {
  id: string;
  title: string;
  stage: Stage['kind'];
  run: Run;
  spent: Micros;
  version: number;
};

/** A summary as it is kept, with the time its film last changed, stamped by the store. */
export type FilmSummary = Summary & { updated: string };

/** A film has no title of its own; the idea it started from names it. */
function titleOf(stage: Stage): string {
  switch (stage.kind) {
    case 'empty':
      return '';
    case 'drafting':
      return stage.idea.text;
    case 'described':
      return stage.description.idea.text;
  }
}

export function summarize(id: string, film: Film): Summary {
  const { stage, run, spent, version } = film.state;
  return { id, title: titleOf(stage), stage: stage.kind, run, spent, version };
}
