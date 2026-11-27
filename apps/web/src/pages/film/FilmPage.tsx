import type { ReactNode } from 'react';

import { FilmParts } from '#features/parts/components/FilmParts/index.ts';
import { useFilmStrip } from '#features/parts/hooks/useFilmStrip.ts';
import { FilmPlayer } from '#features/player/components/FilmPlayer/index.ts';
import { PlayerProvider } from '#features/player/providers/PlayerProvider.tsx';
import { useTheater } from '#features/player/theater.ts';
import { useWide } from '#shared/hooks/useWide.ts';
import { cn } from '#shared/ui/cn.ts';

import { Inspector } from './Inspector.tsx';

// The page's areas: beside the player, the inspector; in theater, the player across the page and
// the parts and the inspector side by side under it. One tree for both, so the player is the same
// element and plays on when theater changes.
const areas = {
  beside:
    'lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:"player_aside"_"parts_aside"]',
  below:
    'lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:[grid-template-areas:"player_player"_"parts_aside"]',
  unjoined:
    'lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:[grid-template-areas:"parts_aside"]',
};

function Layout({ player }: { player?: ReactNode }) {
  const [theater] = useTheater();
  const wide = useWide();
  const below = player !== undefined && theater && wide;

  return (
    <div
      className={cn(
        'grid gap-8 py-6 sm:px-6 lg:gap-x-8 lg:gap-y-10 lg:px-10',
        player === undefined ? areas.unjoined : below ? areas.below : areas.beside,
      )}
    >
      {player && <div className="min-w-0 lg:[grid-area:player]">{player}</div>}
      <div className="min-w-0 lg:[grid-area:parts]">
        <FilmParts />
      </div>
      {/* On a phone, with nothing made yet, the film's next step comes before its parts. Beside the
          player it stays in view, scrolling on its own, with room for its card's shadow. */}
      <aside
        className={cn(
          'flex min-w-0 flex-col gap-4 px-4 sm:px-0 lg:[grid-area:aside]',
          !below &&
            'lg:sticky lg:top-0 lg:-m-7 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:p-7',
          !player && 'max-lg:order-first',
        )}
      >
        <Inspector />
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
