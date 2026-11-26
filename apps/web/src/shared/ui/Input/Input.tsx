import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';

/** The look every text field shares: a quiet fill that turns to the page's colour while typing. */
export const fieldClass = cn(
  'w-full rounded-field border border-transparent bg-surface px-3 text-foreground outline-none transition-colors',
  'placeholder:text-subtle hover:border-border-strong focus:border-border-strong focus:bg-card focus-visible:outline-none',
  'aria-invalid:border-failed',
);

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClass, 'h-10', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(fieldClass, 'field-sizing-content min-h-20 resize-none py-2.5', className)}
      {...props}
    />
  );
}
