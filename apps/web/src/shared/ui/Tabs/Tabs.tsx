import { cn } from '../cn.ts';

/** An underlined tab, for the links between a film's screens; the current one is underlined. */
export const tabClass = cn(
  'relative -mb-px inline-flex h-10 items-center rounded-t-tile border-b-2 max-sm:h-11 border-transparent px-3 font-semibold text-muted transition-colors hover:text-foreground',
  'aria-[current=page]:border-foreground aria-[current=page]:text-foreground',
);

export const tabsListClass = 'flex items-center gap-2 border-b border-border';
