import { cn } from '../cn.ts';

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block animate-pulse rounded-tile bg-surface', className)} />;
}
