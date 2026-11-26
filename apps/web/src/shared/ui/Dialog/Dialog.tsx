import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type ReactNode, useRef } from 'react';

import { Button } from '../Button/index.ts';
import { cn } from '../cn.ts';

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

const placements = {
  center:
    'top-1/2 left-1/2 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-panel p-6 animate-rise',
  left: 'inset-y-0 left-0 w-72 max-w-[85vw] rounded-r-panel p-4 animate-slide',
  bottom:
    'inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-panel px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] animate-sheet',
};

export function DialogContent({
  title,
  description,
  side = 'center',
  className,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  side?: keyof typeof placements;
  className?: string;
  children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);

  return (
    <RadixDialog.Portal>
      {/* One layer for overlay and content, so a dialog opened from another covers it by order. */}
      <RadixDialog.Overlay className="fixed inset-0 z-50 animate-fade bg-overlay" />
      <RadixDialog.Content
        ref={content}
        tabIndex={-1}
        // Focus goes to the dialog itself, not its first control, so opening it lights no ring.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          content.current?.focus();
        }}
        className={cn(
          'fixed z-50 flex flex-col gap-4 border border-border bg-card shadow-pop outline-none',
          placements[side],
          className,
        )}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <RadixDialog.Title className="text-heading font-bold">{title}</RadixDialog.Title>
            {description && (
              <RadixDialog.Description className="mt-1 text-muted">
                {description}
              </RadixDialog.Description>
            )}
          </div>
          <RadixDialog.Close asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="-mt-1 -mr-2">
              <X />
            </Button>
          </RadixDialog.Close>
        </header>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
