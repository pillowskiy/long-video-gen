import { cn } from '../cn.ts';

export type MeterPart = { value: number; label: string; className: string };

/** Parts of a whole laid end to end on one track, such as money spent and held against a budget. */
export function Meter({
  label,
  parts,
  max,
  className,
}: {
  label: string;
  parts: MeterPart[];
  max: number;
  className?: string;
}) {
  const used = parts.reduce((sum, part) => sum + part.value, 0);
  const share = (value: number) => (max > 0 ? Math.min(100, (value / max) * 100) : 0);

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={used}
      className={cn('flex h-2 w-full overflow-hidden rounded-full bg-surface-strong', className)}
    >
      {parts.map((part) => (
        <span
          key={part.label}
          title={part.label}
          className={cn('h-full transition-[width] duration-500', part.className)}
          style={{ width: `${share(part.value)}%` }}
        />
      ))}
    </div>
  );
}
