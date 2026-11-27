import { Clapperboard, ImageOff, LoaderCircle } from 'lucide-react';

import type { Aspect, PartStatus } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';
import { aspectClass } from '#shared/ui/aspect.ts';
import { cn } from '#shared/ui/cn.ts';

import type { Still } from '../../strip.ts';

/**
 * The picture that stands for a part: its image, marked when it is a clip, or for a part not yet
 * made the frame it will open on, dimmed. A part made with no frame to open on shows a moment of
 * its own clip: the browser asks only for the clip's header and the bytes of that moment. In the
 * film's frame, or filling the box it is given; it rounds like a control on its own, and like a
 * field when it sits 6 px inside a card.
 */
export function PartPicture({
  still,
  clip,
  status,
  aspect,
  inset = false,
  className,
}: {
  still: Still | undefined;
  clip?: string | undefined;
  status: PartStatus | undefined;
  aspect?: Aspect;
  inset?: boolean;
  className?: string | undefined;
}) {
  const busy = status === 'sending' || status === 'submitted';
  const awaited = clip === undefined && status !== 'made';

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-surface',
        inset ? 'rounded-field' : 'rounded-control',
        aspect && aspectClass[aspect],
        className,
      )}
    >
      {still?.kind === 'image' ? (
        <img
          src={assetUrl(still.hash)}
          alt=""
          loading="lazy"
          className={cn('size-full object-cover', awaited && 'opacity-40')}
        />
      ) : still?.kind === 'clip' ? (
        <video
          src={`${assetUrl(still.hash)}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          aria-hidden
          className="size-full object-cover"
        />
      ) : (
        <div className="flex size-full items-center justify-center text-subtle [background-image:repeating-linear-gradient(135deg,transparent_0_10px,var(--border)_10px_11px)]">
          {status === 'failed' ? <ImageOff className="size-5" /> : null}
        </div>
      )}

      {busy && (
        <span className="absolute inset-0 flex items-center justify-center bg-background/30">
          <LoaderCircle className="size-5 animate-spin text-foreground" />
        </span>
      )}
      {clip && (
        <span className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full bg-black/55 text-white">
          <Clapperboard className="size-3.5" />
        </span>
      )}
    </div>
  );
}
