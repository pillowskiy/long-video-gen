import type { PartStatus } from '#shared/api/contract.ts';
import type { Tone } from '#shared/ui/Badge/index.ts';
import { cn } from '#shared/ui/cn.ts';

import { statusLooks } from '../../parts.ts';

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-strong text-muted',
  outline: 'bg-surface-strong text-foreground',
  made: 'bg-made-surface text-made',
  busy: 'bg-busy-surface text-busy',
  held: 'bg-held-surface text-held',
  failed: 'bg-failed-surface text-failed',
};

/**
 * A part's id as every screen shows it: a small monospace pill in its state's colour, so K0 and S3
 * stand out from the words around them. A part the film has not got yet is drawn dashed.
 */
export function PartChip({
  label,
  status,
  className,
}: {
  label: string;
  status?: PartStatus | undefined;
  className?: string;
}) {
  const look = status ? statusLooks[status] : undefined;

  return (
    <span
      title={look?.label ?? 'New'}
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-[6px] px-1.5 font-mono text-[11px] leading-none font-semibold',
        look ? tones[look.tone] : 'border border-dashed border-border-strong text-muted',
        className,
      )}
    >
      {label}
    </span>
  );
}
