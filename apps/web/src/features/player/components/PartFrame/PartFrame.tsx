import { Play } from 'lucide-react';

import { assetUrl } from '#shared/api/transport.ts';

import { usePlayer } from '../../providers/player.ts';
import { tileAt } from '../../thumbnails.ts';
import { formatClock } from '../../timeline.ts';

/**
 * A part of the joined film as a frame cut from the film's sprite; a click plays the film from
 * the part's start, in the one player on the page.
 */
export function PartFrame({ id }: { id: string }) {
  const { output, spans, playFrom } = usePlayer();
  const span = spans.find((each) => each.id === id);
  if (!span) return null;

  const { thumbnails } = output;
  const tile = tileAt(thumbnails, span.start + Math.min(1, (span.end - span.start) / 2));

  return (
    <button
      type="button"
      onClick={() => playFrom(span.start)}
      className="group -m-1.5 flex items-center gap-3 rounded-card p-1.5 text-left transition-colors hover:bg-surface"
    >
      <span
        className="relative block shrink-0 overflow-hidden rounded-field bg-black bg-no-repeat"
        style={{
          backgroundImage: `url(${assetUrl(thumbnails.sprite.hash)})`,
          backgroundPosition: `-${tile.x}px -${tile.y}px`,
          width: thumbnails.width,
          height: thumbnails.height,
        }}
      >
        {/* The shade of the player's own glyph: white reads on it over a light frame as on a dark one. */}
        <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Play className="size-6" />
        </span>
      </span>
      <span className="text-caption text-muted">
        <span className="block font-semibold text-foreground">Play from here</span>
        {formatClock(span.start)}–{formatClock(span.end)}
      </span>
    </button>
  );
}
