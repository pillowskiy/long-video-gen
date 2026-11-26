import type { ReactNode } from 'react';

import { cn } from '../cn.ts';

/** A labelled control with its hint, or the API's complaint about it. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-caption font-semibold text-muted">{label}</span>
      {children}
      {error ? (
        <span className="text-caption text-failed">{error}</span>
      ) : (
        hint && <span className="text-caption text-subtle">{hint}</span>
      )}
    </label>
  );
}
