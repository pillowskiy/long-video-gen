import type { ReactNode } from 'react';

import { cn } from '../cn.ts';

export const tones = {
  neutral: 'bg-surface text-muted',
  outline: 'border border-border-strong text-muted',
  made: 'bg-made-surface text-made',
  busy: 'bg-busy-surface text-busy',
  held: 'bg-held-surface text-held',
  failed: 'bg-failed-surface text-failed',
};

export type Tone = keyof typeof tones;

export function Badge({
  tone = 'neutral',
  dot = false,
  pulse = false,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  pulse?: boolean;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn('size-1.5 rounded-full bg-current', pulse && 'animate-pulse')} />}
      {children}
    </span>
  );
}
