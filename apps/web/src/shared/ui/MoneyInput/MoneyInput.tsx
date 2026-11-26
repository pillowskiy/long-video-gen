import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';
import { Input } from '../Input/index.ts';

/** Dollars typed as text, so "1." can be on its way to "1.50"; the caller parses it. */
export function MoneyInput({ className, ...props }: Omit<ComponentProps<'input'>, 'inputMode'>) {
  return (
    <span className={cn('relative block', className)}>
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
        $
      </span>
      <Input inputMode="decimal" className="pl-6 font-semibold tabular-nums" {...props} />
    </span>
  );
}
