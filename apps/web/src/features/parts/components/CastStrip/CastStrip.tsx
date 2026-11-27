import { Avatar } from '#shared/ui/Avatar/index.ts';
import { cn } from '#shared/ui/cn.ts';

import { statusLooks } from '../../parts.ts';
import type { Tile } from '../../strip.ts';

const dots = {
  neutral: 'bg-subtle',
  outline: 'bg-subtle',
  made: 'bg-made',
  busy: 'bg-busy animate-pulse',
  held: 'bg-held',
  failed: 'bg-failed',
};

/** The bible's references as a cast list: who and where the story happens, each one a face. */
export function CastStrip({
  tiles,
  selected,
  onSelect,
}: {
  tiles: Tile[];
  selected: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <ul
      aria-label="Cast and places"
      className="-mx-1 flex scroll-px-1 gap-3 overflow-x-auto px-1 pt-1 pb-2"
    >
      {tiles.map((tile) => {
        const look = tile.part ? statusLooks[tile.part.status] : undefined;
        return (
          <li key={tile.id}>
            <button
              type="button"
              aria-pressed={tile.id === selected}
              onClick={() => onSelect(tile.id)}
              className="group flex w-18 flex-col items-center gap-1.5"
            >
              <span className="relative">
                <Avatar
                  name={tile.label}
                  image={tile.poster}
                  size="lg"
                  className={cn(
                    'ring-2 transition-shadow',
                    tile.id === selected
                      ? 'ring-foreground/70'
                      : 'ring-transparent group-hover:ring-border-strong',
                  )}
                />
                {look && (
                  <span
                    title={look.label}
                    className={cn(
                      'absolute right-0.5 bottom-0.5 size-3 rounded-full ring-2 ring-background',
                      dots[look.tone],
                    )}
                  />
                )}
              </span>
              <span className="w-full truncate text-center text-caption font-semibold">
                {tile.label}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
