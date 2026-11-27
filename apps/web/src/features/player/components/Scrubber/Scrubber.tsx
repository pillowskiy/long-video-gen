import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';
import { cn } from '#shared/ui/cn.ts';

import { usePlayer, usePlayhead } from '../../providers/player.ts';
import { formatClock, type Seam, spanAt } from '../../timeline.ts';
import { FramePreview } from './FramePreview.tsx';
import { SeamMarker } from './SeamMarker.tsx';

// The keys the scrubber answers itself, so the player's own shortcuts leave them to it.
const STEPS: Record<string, (seconds: number, duration: number) => number> = {
  ArrowLeft: (seconds) => seconds - 1,
  ArrowRight: (seconds) => seconds + 1,
  PageDown: (seconds) => seconds - 10,
  PageUp: (seconds) => seconds + 10,
  Home: () => 0,
  End: (_, duration) => duration,
};

/**
 * The film's scrubber, made of its parts the way a video site shows chapters, with every seam
 * marked by its verdict. The frame under the pointer follows it over the seams too, where it shows
 * the seam's own frame; a click on a seam opens its checks there, and the film plays on.
 */
export function Scrubber() {
  const { output, spans, seams, duration, selectedSeam, seek, openSeam } = usePlayer();
  const playhead = usePlayhead();
  const { selected: part } = useSelectedPart();
  const track = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number>();
  const [onSeam, setOnSeam] = useState<Seam>();

  // The player leaves the keys the scrubber answers to the scrubber, as media-chrome reads them.
  useEffect(() => {
    track.current?.setAttribute('keysused', Object.keys(STEPS).join(' '));
  }, []);

  const share = (seconds: number) => `${(seconds / duration) * 100}%`;
  const at = (event: { clientX: number }) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return 0;

    return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
  };
  const press = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;

    event.preventDefault();
    seek(step(playhead, duration));
  };

  const shown = onSeam ? onSeam.time : hover;
  const playing = spanAt(spans, playhead);

  return (
    <div
      className="relative px-3 pt-2"
      onPointerMove={(event) => setHover(at(event))}
      onPointerLeave={() => {
        setHover(undefined);
        setOnSeam(undefined);
      }}
    >
      <FramePreview
        thumbnails={output.thumbnails}
        at={shown}
        span={shown === undefined ? undefined : spanAt(spans, shown)}
        seam={onSeam}
        left={share(shown ?? 0)}
      />

      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(playhead)}
        aria-valuetext={`${formatClock(playhead)} of ${formatClock(duration)}${playing ? `, ${playing.label}` : ''}`}
        onKeyDown={press}
        onClick={(event) => seek(at(event))}
        className="group flex h-8 items-center gap-[3px] rounded-full focus-visible:outline-white/70 max-sm:h-11"
      >
        {spans.map((span) => {
          const length = span.end - span.start;
          const played = Math.min(1, Math.max(0, (playhead - span.start) / length));
          return (
            <span
              key={span.id}
              style={{ flexGrow: length }}
              className={cn(
                'relative h-1 basis-0 overflow-hidden rounded-full transition-[height] group-hover:h-1.5',
                span.id === part ? 'h-1.5 bg-white/60' : 'bg-white/30',
              )}
            >
              <span
                className="absolute inset-y-0 left-0 bg-white"
                style={{ width: `${played * 100}%` }}
              />
            </span>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-x-3 top-2 h-8 *:pointer-events-auto max-sm:h-11">
        {seams.map((seam) => (
          <SeamMarker
            key={seam.key}
            seam={seam}
            left={share(seam.time)}
            chosen={seam.key === selectedSeam}
            onOpen={() => openSeam(seam.key)}
            onHover={(over) => setOnSeam(over ? seam : undefined)}
          />
        ))}
      </div>
    </div>
  );
}
