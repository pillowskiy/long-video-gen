import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import type { Description } from '#shared/api/contract.ts';
import { cn } from '#shared/ui/cn.ts';

import type { Flag } from '../../parts.ts';
import type { Tile } from '../../strip.ts';
import { FilmstripCard } from './FilmstripCard.tsx';
import { useStripScroll } from './useStripScroll.ts';

const keys: Record<string, (at: number, last: number) => number> = {
  ArrowRight: (at, last) => Math.min(last, at + 1),
  ArrowLeft: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_, last) => last,
};

function EdgeButton({
  direction,
  shown,
  onPage,
}: {
  direction: 1 | -1;
  shown: boolean;
  onPage: () => void;
}) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 w-14 from-background to-transparent transition-opacity',
          direction === 1 ? '-right-1 bg-linear-to-l' : '-left-1 bg-linear-to-r',
          !shown && 'opacity-0',
        )}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onPage}
        className={cn(
          'absolute top-10 flex size-8 items-center justify-center rounded-full border border-border bg-card shadow-pop transition-opacity hover:bg-surface [&_svg]:size-4',
          direction === 1 ? 'right-1' : 'left-1',
          !shown && 'pointer-events-none opacity-0',
        )}
      >
        {direction === 1 ? <ChevronRight /> : <ChevronLeft />}
      </button>
    </>
  );
}

/**
 * The storyboard as a filmstrip: the opening frame, then each part continuing the one before it,
 * in the order they are made. It scrolls sideways by wheel, trackpad, touch, its edge buttons or
 * the arrow keys, which also move the selection; the selected part is kept in view.
 */
export function Filmstrip({
  label,
  tiles,
  description,
  images,
  flags,
  edited,
  selected,
  onSelect,
}: {
  label: string;
  tiles: Tile[];
  description: Description;
  images: Map<string, string | undefined>;
  flags?: Map<string, Flag[]> | undefined;
  edited?: Set<string> | undefined;
  selected: string | undefined;
  onSelect: (id: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const scroll = useStripScroll(list);

  const names = new Map(description.bible.references.map((each) => [each.id, each.name]));
  const segments = new Map(description.storyboard.segments.map((each) => [each.id, each]));
  const current = Math.max(
    0,
    tiles.findIndex((tile) => tile.id === selected),
  );

  useEffect(() => {
    const element = list.current;
    const card = element?.querySelector<HTMLElement>(`[data-part="${selected}"]`);
    if (!element || !card) return;

    const left = card.offsetLeft - element.offsetLeft;
    const hidden =
      left < element.scrollLeft ||
      left + card.offsetWidth > element.scrollLeft + element.clientWidth;
    if (hidden) element.scrollTo({ left: left - 16, behavior: 'smooth' });
  }, [selected]);

  const move = (event: KeyboardEvent) => {
    const step = keys[event.key];
    if (!step) return;

    event.preventDefault();
    const next = tiles[step(current, tiles.length - 1)];
    if (!next) return;

    onSelect(next.id);
    list.current?.querySelector<HTMLElement>(`[data-part="${next.id}"]`)?.focus();
  };

  return (
    <div className="relative">
      <div
        ref={list}
        role="listbox"
        aria-label={label}
        aria-orientation="horizontal"
        className="-mx-1 -mt-1 flex snap-x scroll-px-1 items-stretch gap-1 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-2 [scrollbar-width:thin]"
      >
        {tiles.map((tile, index) => {
          const segment = segments.get(tile.id);
          const shows = segment?.shows ?? description.storyboard.opening.shows;
          return (
            <FilmstripCard
              key={tile.id}
              tile={tile}
              segment={segment}
              cast={shows.map((id) => ({ id, name: names.get(id) ?? id, image: images.get(id) }))}
              flags={flags?.get(tile.id) ?? []}
              edited={edited?.has(tile.id) ?? false}
              selected={tile.id === selected}
              focusable={index === current}
              onSelect={() => onSelect(tile.id)}
              onKeyDown={move}
            />
          );
        })}
      </div>
      <EdgeButton direction={-1} shown={scroll.back} onPage={() => scroll.page(-1)} />
      <EdgeButton direction={1} shown={scroll.forward} onPage={() => scroll.page(1)} />
    </div>
  );
}
