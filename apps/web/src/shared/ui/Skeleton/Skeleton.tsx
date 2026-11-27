import { cn } from '../cn.ts';

/** The shape of what is coming: it pulses while it comes, and holds still once nothing will. */
export function Skeleton({
  still = false,
  pill = false,
  className,
}: {
  still?: boolean;
  pill?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'block bg-surface',
        pill ? 'rounded-full' : 'rounded-tile',
        !still && 'animate-pulse',
        className,
      )}
    />
  );
}
