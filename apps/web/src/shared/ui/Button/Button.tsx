import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';

export const buttonVariants = {
  primary: 'bg-primary text-primary-ink hover:bg-primary-hover',
  secondary: 'bg-surface text-foreground hover:bg-surface-strong',
  outline: 'border border-border-strong text-foreground hover:bg-surface',
  ghost: 'text-muted hover:bg-surface hover:text-foreground',
  // Quiet until it is about to remove something.
  'ghost-danger': 'text-muted hover:bg-surface hover:text-failed',
  // Its words are as close to AA as the tint allows, so a hover thins the tint rather than dim them.
  danger: 'bg-failed-surface text-failed hover:bg-failed-surface/60',
};

const sizes = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-9 gap-2 px-4',
  lg: 'h-11 gap-2 px-5 text-[15px]',
  icon: 'size-8 max-sm:size-11',
};

export type ButtonLook = {
  variant?: keyof typeof buttonVariants | undefined;
  size?: keyof typeof sizes | undefined;
};

/** The look of a button, for links that act as one. */
export const buttonClass = ({ variant = 'secondary', size = 'md' }: ButtonLook = {}) =>
  cn(
    'inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors',
    '[&_svg]:size-4 [&_svg]:shrink-0',
    buttonVariants[variant],
    sizes[size],
  );

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonLook) {
  return (
    <button type={type} className={cn(buttonClass({ variant, size }), className)} {...props} />
  );
}
