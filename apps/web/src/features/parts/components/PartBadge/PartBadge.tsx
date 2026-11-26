import type { PartStatus } from '#shared/api/contract.ts';
import { Badge } from '#shared/ui/Badge/index.ts';

import { statusLooks } from '../../parts.ts';

export function PartBadge({ status, className }: { status: PartStatus; className?: string }) {
  const look = statusLooks[status];
  return (
    <Badge tone={look.tone} dot pulse={look.busy} className={className}>
      {look.label}
    </Badge>
  );
}
