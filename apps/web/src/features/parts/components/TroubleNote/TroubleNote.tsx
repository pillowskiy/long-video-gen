import type { Part } from '#shared/api/contract.ts';
import { cn } from '#shared/ui/cn.ts';

import { troubleOf } from '../../parts.ts';

/** Why a part is stuck, in the provider's words where it gave some, and what can be done next. */
export function TroubleNote({ part }: { part: Part }) {
  const trouble = troubleOf(part);
  if (!trouble) return null;

  const held = part.status === 'unknown';
  return (
    <div className={cn('rounded-control p-3', held ? 'bg-held-surface' : 'bg-failed-surface')}>
      <p className={cn('font-bold', held ? 'text-held' : 'text-failed')}>{trouble.title}</p>
      {trouble.reason && <p className="mt-0.5 font-medium">“{trouble.reason}”</p>}
      <p className="mt-1 text-caption text-muted">{trouble.next}</p>
    </div>
  );
}
