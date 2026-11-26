import { cn } from '#shared/ui/cn.ts';

import type { Seam } from '../../timeline.ts';

/** A seam on the scrubber, coloured by its verdict and named by it for a screen reader. */
export function SeamMarker({
  seam,
  left,
  chosen,
  onOpen,
  onHover,
}: {
  seam: Seam;
  left: string;
  chosen: boolean;
  onOpen: () => void;
  onHover: (over: boolean) => void;
}) {
  const { ok } = seam.verdict;

  return (
    <button
      type="button"
      aria-label={`Seam ${seam.before.label}|${seam.after.label}: ${ok ? 'passed' : 'failed'}`}
      aria-pressed={chosen}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      style={{ left }}
      className={cn(
        'absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 transition-transform hover:scale-125 focus-visible:scale-125',
        ok ? 'bg-made' : 'bg-failed',
        chosen ? 'size-4 ring-white' : 'size-3 ring-black/60',
      )}
    />
  );
}
