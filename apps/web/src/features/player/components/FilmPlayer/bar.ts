// Every control of the player's bar is the same round chip of dark glass, as media-chrome's own
// are dressed in the theme: 36 px, and 44 px to a finger.

/** A round chip holding one icon. */
export const barControl =
  'flex size-9 shrink-0 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65 active:bg-black/75 max-sm:size-11 [&_svg]:size-[18px]';

/** A chip holding an icon and a word, as wide as they need. */
export const barPill =
  'flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-black/45 px-3 text-[13px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/65 active:bg-black/75 max-sm:h-11 [&_svg]:size-[18px]';

/** A chip that is switched on. */
export const barPressed = 'bg-white text-black hover:bg-white/90';
