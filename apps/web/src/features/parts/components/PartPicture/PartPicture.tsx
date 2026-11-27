import { Clapperboard, ImageOff, LoaderCircle } from 'lucide-react';

import type { Aspect, PartStatus } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';
import { aspectClass } from '#shared/ui/aspect.ts';
import { cn } from '#shared/ui/cn.ts';

/**
 * The picture that stands for a part: its image, marked when it is a clip, or for a part not yet
 * made the frame it will open on, dimmed. In the film's frame, or filling the box it is given; it
 * rounds like a control on its own, and like a field when it sits 6 px inside a card.
 */
export function PartPicture({
  poster,
  clip,
  status,
  aspect,
  inset = false,
  className,
}: {
  poster: string | undefined;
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
      {poster ? (
        <img
          src={assetUrl(poster)}
          alt=""
          loading="lazy"
          className={cn('size-full object-cover', awaited && 'opacity-40')}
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
