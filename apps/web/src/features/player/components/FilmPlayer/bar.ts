import { cn } from '#shared/ui/cn.ts';

// Every control of the player's bar is the same round chip of dark glass, as media-chrome's own
// are dressed in the theme: 36 px, and 44 px to a finger. A look owns its fill and its ink in every
// state, since joined classes of one kind are decided by the stylesheet's order, not by ours.

const shapes = {
  round: 'size-9 max-sm:size-11',
  pill: 'h-9 gap-1.5 px-3 text-[13px] font-semibold max-sm:h-11',
};

/** Glass over the picture; lit while switched on; bare inside a pane of glass of its own. */
export const barLooks = {
  glass: 'bg-black/45 text-white hover:bg-black/65 active:bg-black/75',
  on: 'bg-white text-black hover:bg-white/90 active:bg-white/75',
  bare: 'text-white hover:bg-black/65 active:bg-black/75',
};

type BarLook = keyof typeof barLooks;

/** A chip of the bar: round for an icon, a pill for an icon and a word. */
export const barChip = ({
  pill = false,
  look = 'glass',
}: { pill?: boolean; look?: BarLook } = {}) =>
  cn(
    'flex shrink-0 items-center justify-center rounded-full backdrop-blur-sm transition-colors [&_svg]:size-[18px]',
    pill ? shapes.pill : shapes.round,
    barLooks[look],
  );
