import { Plus } from 'lucide-react';
import { NavLink } from 'react-router';

import { FilmList } from '#features/films/components/FilmList/index.ts';
import { transport } from '#shared/api/transport.ts';
import { Badge } from '#shared/ui/Badge/index.ts';

import { navItem } from './nav-item.ts';
import { ThemeMenu } from './ThemeMenu.tsx';

/** Where the person can go: a new film, every film, and the theme. */
export function Navigation({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { label } = transport();

  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <nav aria-label="Main" className="flex flex-col gap-1">
        <NavLink to="/" end className={navItem} onClick={onNavigate}>
          <Plus />
          New film
        </NavLink>
      </nav>

      <section className="flex min-h-0 flex-1 flex-col gap-2">
        <h2 className="px-3 text-caption font-semibold tracking-wide text-muted uppercase">
          Films
        </h2>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <FilmList onNavigate={onNavigate} />
        </div>
      </section>

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        {label && (
          <Badge tone="held" className="self-start">
            {label}
          </Badge>
        )}
        <ThemeMenu />
      </div>
    </div>
  );
}
