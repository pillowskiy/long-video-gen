import { cn } from '#shared/ui/cn.ts';

/** The look of a row in the navigation, filled while it is the page on show. */
export const navItem = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex h-8 items-center gap-2.5 rounded-control px-3 max-sm:h-11 font-semibold transition-colors [&_svg]:size-4',
    isActive ? 'bg-surface-strong' : 'hover:bg-surface',
  );
