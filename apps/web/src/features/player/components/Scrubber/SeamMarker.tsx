import { cn } from '#shared/ui/cn.ts';

import type { Seam } from '../../timeline.ts';

/**
 * A seam on the scrubber, coloured by its verdict and named by it for a screen reader: a 10 px dot
 * in a 32 px target (44 px to a finger) that opens the seam's checks where it is, playing on.
 */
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
      className="group/seam absolute top-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full max-sm:size-11"
    >
      <span
        className={cn(
          'rounded-full ring-2 transition-transform group-hover/seam:scale-125 group-focus-visible/seam:scale-125',
          ok ? 'bg-made' : 'bg-failed',
          chosen ? 'size-3.5 ring-white' : 'size-2.5 ring-black/60',
        )}
      />
    </button>
  );
}
