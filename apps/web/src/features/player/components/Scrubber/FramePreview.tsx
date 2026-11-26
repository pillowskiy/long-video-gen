import { PartChip } from '#features/parts/components/PartChip/index.ts';
import type { Thumbnails } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';
import { cn } from '#shared/ui/cn.ts';

import { tileAt } from '../../thumbnails.ts';
import { formatClock, type Seam, type Span } from '../../timeline.ts';

/**
 * The frame under the pointer on the scrubber, cut from the film's sprite, with the part it is
 * in; over a seam, the seam's own frame with its verdict. One box, its picture inset in it.
 */
export function FramePreview({
  thumbnails,
  at,
  span,
  seam,
  left,
}: {
  thumbnails: Thumbnails | undefined;
  at: number | undefined;
  span: Span | undefined;
  seam: Seam | undefined;
  left: string;
}) {
  const tile = thumbnails && at !== undefined ? tileAt(thumbnails, at) : undefined;
  const verdict = seam?.verdict.ok ? 'passed' : 'failed';

  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute bottom-full mb-3 min-w-42 -translate-x-1/2 rounded-control bg-black/85 p-1 shadow-pop ring-1 transition-opacity',
        seam ? (seam.verdict.ok ? 'ring-made' : 'ring-failed') : 'ring-white/15',
        at === undefined && 'opacity-0',
      )}
      style={{ left: `clamp(5.25rem, ${left}, calc(100% - 5.25rem))` }}
    >
      {thumbnails && tile && (
        <span
          className="block rounded-tile bg-black bg-no-repeat"
          style={{
            backgroundImage: `url(${assetUrl(thumbnails.sprite.hash)})`,
            backgroundPosition: `-${tile.x}px -${tile.y}px`,
            width: thumbnails.width,
            height: thumbnails.height,
          }}
        />
      )}
      <span className="flex items-center gap-1.5 px-1 pt-1 text-caption font-semibold text-white tabular-nums">
        {seam ? (
          <>
            <PartChip label={seam.before.label} status={seam.verdict.ok ? 'made' : 'failed'} />
            <PartChip label={seam.after.label} status={seam.verdict.ok ? 'made' : 'failed'} />
            <span className={seam.verdict.ok ? 'text-made' : 'text-failed'}>{verdict}</span>
          </>
        ) : (
          span && <PartChip label={span.label} status="made" />
        )}
        <span className="ml-auto">{formatClock(at ?? 0)}</span>
      </span>
    </div>
  );
}
