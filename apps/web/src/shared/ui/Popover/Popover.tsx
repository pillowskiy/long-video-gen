import * as RadixPopover from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverClose = RadixPopover.Close;

export function PopoverContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof RadixPopover.Content>) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 min-w-44 animate-fade rounded-card border border-border bg-card p-1.5 shadow-pop outline-none',
          className,
        )}
        {...props}
      />
    </RadixPopover.Portal>
  );
}

/** A row of a popover's menu. */
export function MenuItem({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left font-medium hover:bg-surface [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  );
}
