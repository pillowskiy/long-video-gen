import { NavLink } from 'react-router';

import { formatUsd } from '#shared/money.ts';
import { cn } from '#shared/ui/cn.ts';
import { Skeleton } from '#shared/ui/Skeleton/index.ts';

import { useFilms } from '../../hooks/useFilms.ts';
import { runStateOf } from '../../run.ts';

const dots = {
  neutral: 'bg-subtle',
  outline: 'bg-subtle',
  made: 'bg-made',
  busy: 'bg-busy',
  held: 'bg-held',
  failed: 'bg-failed',
};

/** Every film, newest first as the API lists them, each with what it is doing and what it spent. */
export function FilmList({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { data: films, isPending, isError } = useFilms();

  if (isPending) {
    return (
      <div className="flex flex-col gap-2 px-3 py-1">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }
  if (isError)
    return <p className="px-3 text-caption text-failed">The films could not be loaded.</p>;
  if (films.length === 0) return <p className="px-3 text-caption text-subtle">No films yet.</p>;

  return (
    <ul className="flex flex-col gap-0.5">
      {films.map((film) => {
        const state = runStateOf(film.stage, film.run);
        return (
          <li key={film.id}>
            <NavLink
              to={`/films/${film.id}`}
              onClick={onNavigate}
              title={`${film.title} · ${state.label}`}
              className={({ isActive }) =>
                cn(
                  'flex h-9 items-center gap-2.5 rounded-control px-3 font-medium max-sm:h-11 transition-colors',
                  isActive ? 'bg-surface-strong' : 'hover:bg-surface',
                )
              }
            >
              <span
                aria-label={state.label}
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  dots[state.tone],
                  state.busy && 'animate-pulse',
                )}
              />
              <span className="min-w-0 flex-1 truncate">{film.title}</span>
              <span className="text-caption text-subtle tabular-nums">{formatUsd(film.spent)}</span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}
