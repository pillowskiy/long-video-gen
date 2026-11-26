import type { ReactNode } from 'react';

import { FilmParts } from '#features/parts/components/FilmParts/index.ts';
import { useFilmStrip } from '#features/parts/hooks/useFilmStrip.ts';
import { FilmPlayer } from '#features/player/components/FilmPlayer/index.ts';
import { PlayerProvider } from '#features/player/providers/PlayerProvider.tsx';
import { useTheater } from '#features/player/theater.ts';
import { useWide } from '#shared/hooks/useWide.ts';
import { cn } from '#shared/ui/cn.ts';

import { Inspector } from './Inspector.tsx';

function Layout({ player }: { player?: ReactNode }) {
  const [theater] = useTheater();
  const wide = useWide();
  const inspector = <Inspector />;

  // In theater mode the player spans the page and the side column flows below it.
  if (player && theater && wide) {
    return (
      <div className="flex flex-col gap-8 py-6 lg:px-10">
        {player}
        <div className="grid grid-cols-2 gap-8">
          <FilmParts />
          <div className="flex flex-col gap-4">{inspector}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:px-10">
      <div className="flex min-w-0 flex-col gap-10">
        {player}
        <FilmParts />
      </div>
      {/* On a phone, with nothing made yet, the film's next step comes before its parts. */}
      <aside
        className={cn(
          'flex min-w-0 flex-col gap-4 px-4 sm:px-0 lg:sticky lg:top-6 lg:-mx-1 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:px-1 lg:pb-1',
          !player && 'max-lg:order-first',
        )}
      >
        {inspector}
      </aside>
    </div>
  );
}

/** The film as it is made and once it is: the player, its parts in order, and one inspector. */
export function FilmPage() {
  const { joined } = useFilmStrip();
  if (!joined) return <Layout />;

  return (
    <PlayerProvider output={joined}>
      <Layout player={<FilmPlayer />} />
    </PlayerProvider>
  );
}
