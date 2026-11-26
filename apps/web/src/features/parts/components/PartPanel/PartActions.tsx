import { Plus, RefreshCw, Trash2 } from 'lucide-react';

import { Button } from '#shared/ui/Button/index.ts';
import { cn } from '#shared/ui/cn.ts';

import type { PartAction } from '../../parts.ts';

/** The changes the part allows, in one row of equal buttons so none falls onto a line alone. */
export function PartActions({
  actions,
  onRemake,
  onInsert,
  onRemove,
}: {
  actions: PartAction[];
  onRemake: () => void;
  onInsert: () => void;
  onRemove: () => void;
}) {
  const shown = actions.filter(
    (action) => action === 'remake' || action === 'insert-after' || action === 'remove',
  );
  if (shown.length === 0) return null;

  return (
    <div className={cn('grid gap-2', shown.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
      {shown.includes('remake') && (
        <Button size="sm" variant="primary" onClick={onRemake}>
          <RefreshCw />
          Remake
        </Button>
      )}
      {shown.includes('insert-after') && (
        <Button size="sm" onClick={onInsert}>
          <Plus />
          Insert
        </Button>
      )}
      {shown.includes('remove') && (
        <Button size="sm" variant="ghost" className="hover:text-failed" onClick={onRemove}>
          <Trash2 />
          Remove
        </Button>
      )}
    </div>
  );
}
