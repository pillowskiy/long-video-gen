import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { useWide } from '#shared/hooks/useWide.ts';

import { Button } from '../Button/index.ts';
import { Card } from '../Card/index.ts';
import { Dialog, DialogContent } from '../Dialog/index.ts';

/**
 * What the person opened beside the content: a card in the side column on a wide screen, a bottom
 * sheet on a phone, where a column below the content would be out of sight.
 */
export function SidePanel({
  title,
  onClose,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const wide = useWide();

  if (wide) {
    return (
      <Card className="flex flex-col gap-4 p-5">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-heading font-bold">{title}</div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            className="-mr-2"
            onClick={onClose}
          >
            <X />
          </Button>
        </header>
        {children}
      </Card>
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent side="bottom" title={<span className="flex items-center gap-2">{title}</span>}>
        {children}
      </DialogContent>
    </Dialog>
  );
}
