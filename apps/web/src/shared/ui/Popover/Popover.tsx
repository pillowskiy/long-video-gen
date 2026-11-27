import * as RadixPopover from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverClose = RadixPopover.Close;

const looks = {
  card: 'border-border bg-card shadow-pop',
  // Over the player: dark glass, whatever the theme.
  glass: 'border-white/10 bg-black/75 text-white shadow-pop backdrop-blur-md',
};

/**
 * A card that opens beside its trigger. It is never taller than the room it has, and scrolls
 * inside it; it leaves as it came, fading and sliding back.
 */
export function PopoverContent({
  className,
  sideOffset = 6,
  look = 'card',
  ...props
}: ComponentProps<typeof RadixPopover.Content> & { look?: keyof typeof looks }) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        sideOffset={sideOffset}
        data-look={look}
        className={cn(
          'group/popover z-50 max-h-(--radix-popover-content-available-height) min-w-44 animate-fade overflow-y-auto rounded-card border p-1.5 outline-none data-[state=closed]:animate-leave',
          looks[look],
          className,
        )}
        {...props}
      />
    </RadixPopover.Portal>
  );
}

/**
 * A row of a popover's menu: 10 px round inside the card's 16 px and 6 px padding, at least 36 px
 * tall and 44 px on a phone, growing with its words, and lit by white on glass.
 */
export const menuItemClass =
  'flex min-h-9 w-full items-center gap-2.5 rounded-field px-2.5 text-left font-medium hover:bg-surface max-sm:min-h-11 group-data-[look=glass]/popover:hover:bg-white/10 [&_svg]:size-4';

/** A row of a popover's menu. */
export function MenuItem({ className, ...props }: ComponentProps<'button'>) {
  return <button type="button" className={cn(menuItemClass, className)} {...props} />;
}
