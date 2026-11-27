import { Download, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

import { type FilmBody, joinedOf } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';
import { Badge } from '#shared/ui/Badge/index.ts';
import { buttonClass } from '#shared/ui/Button/index.ts';
import { tabClass, tabsListClass } from '#shared/ui/Tabs/index.ts';

import { fileNameOf } from '../../files.ts';
import { useFilmTitle } from '../../hooks/useFilms.ts';
import { useLinked } from '../../link.ts';
import { runStateOf } from '../../run.ts';

/** A film's title, what it is doing, and the links between its storyboard and the film itself. */
export function FilmHeader({ film, money }: { film: FilmBody; money?: ReactNode }) {
  const { id, view, description } = film;
  const listed = useFilmTitle(id);
  // While the API is away, what the header says may be old: it says so, and stops pulsing.
  const linked = useLinked(id);
  const title = listed ?? description?.idea.text ?? 'A new film';

  const output = joinedOf(view.parts);
  const finished = output !== undefined;
  const state = runStateOf(view.stage, view.run, finished);
  const facts = description
    ? [
        `${description.idea.seconds} s`,
        description.idea.aspect,
        `${description.storyboard.segments.length} parts`,
        `version ${view.version}`,
      ]
    : [`version ${view.version}`];

  return (
    <header className="flex flex-col gap-4 px-4 pt-5 sm:px-6 lg:px-10 lg:pt-8">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-80">
          <div className="flex items-center gap-3">
            <h1 className="line-clamp-2 text-title font-bold">{title}</h1>
            <Badge tone={state.tone} dot pulse={state.busy && linked}>
              {state.label}
            </Badge>
            {!linked && (
              <span role="status" className="flex items-center gap-1.5 text-caption text-muted">
                <LoaderCircle className="size-3.5 animate-spin" />
                Reconnecting…
              </span>
            )}
          </div>
          <p className="mt-1 text-muted">{facts.join(' · ')}</p>
          {money && <div className="mt-2">{money}</div>}
        </div>
        {output && (
          <a
            href={assetUrl(output.asset.hash)}
            download={fileNameOf(title, output.probe.frames / output.probe.fps)}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            <Download />
            Download
          </a>
        )}
      </div>

      {description && (
        <nav aria-label="Film" className={tabsListClass}>
          <NavLink end to={`/films/${id}/storyboard`} className={tabClass}>
            Storyboard
          </NavLink>
          <NavLink end to={`/films/${id}/film`} className={tabClass}>
            Film
          </NavLink>
        </nav>
      )}
    </header>
  );
}
