import { TriangleAlert } from 'lucide-react';

import { HelpTip } from '#shared/ui/HelpTip/index.ts';

import type { Flag } from '../../parts.ts';

/** What the composer flagged in the part, each against the limit it passed. */
export function PartFlags({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return null;

  return (
    <ul className="flex flex-col gap-1">
      {flags.map((flag) => (
        <li key={flag.name} className="flex items-center gap-2 text-caption">
          <TriangleAlert className="size-3.5 shrink-0 text-failed" />
          <span className="font-semibold">{flag.label}</span>
          {flag.limit && <span className="text-muted tabular-nums">limit {flag.limit}</span>}
          <HelpTip label={flag.term}>{flag.means}</HelpTip>
        </li>
      ))}
    </ul>
  );
}
