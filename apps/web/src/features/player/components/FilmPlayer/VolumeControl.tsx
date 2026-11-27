import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '#shared/ui/cn.ts';

import { useMediaValue } from '../../hooks/useMediaValue.ts';
import { setVolume, toggleMuted } from '../../media.ts';
import { usePlayer } from '../../providers/player.ts';
import { barChip } from './bar.ts';

const LEVEL_KEYS: Record<string, (level: number) => number> = {
  ArrowLeft: (level) => level - 0.05,
  ArrowDown: (level) => level - 0.05,
  ArrowRight: (level) => level + 0.05,
  ArrowUp: (level) => level + 0.05,
  Home: () => 0,
  End: () => 1,
};

/**
 * The sound: a speaker whose icon follows the level, muting on a click or `m`, and a slider that
 * opens on hover or focus, or on a tap where there is no hover: inside the chip, which grows into a
 * pill, where the bar has room for it; above it elsewhere, so the bar never overflows. Closed, the
 * slider is hidden, so the keyboard reaches it only through the speaker, which opens it.
 */
export function VolumeControl() {
  const { video } = usePlayer();
  const volume = useMediaValue(video, 'volumechange', (element) => element.volume, 1);
  const muted = useMediaValue(video, 'volumechange', (element) => element.muted, false);
  const [touched, setTouched] = useState(false);
  const slider = useRef<HTMLInputElement>(null);

  // The arrows move the level while the slider has focus: the player leaves them to it, but it
  // still cancels their default on any range of its own, so the level is moved here.
  useEffect(() => {
    slider.current?.setAttribute('keysused', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home End');
  }, []);

  const silent = muted || volume === 0;
  const Icon = silent ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className="group/volume relative flex shrink-0 items-center rounded-full bg-black/45 backdrop-blur-sm"
      onPointerLeave={() => setTouched(false)}
    >
      <button
        type="button"
        aria-label={silent ? 'Unmute ( m )' : 'Mute ( m )'}
        onClick={(event) => {
          // Where there is no hover, the first tap opens the slider and the next one mutes.
          const tap =
            event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === 'touch';
          if (tap && !touched) return setTouched(true);
          if (video) toggleMuted(video);
        }}
        className={barChip({ look: 'bare' })}
      >
        <Icon />
      </button>
      <input
        ref={slider}
        type="range"
        aria-label="Volume"
        aria-valuetext={`${Math.round((silent ? 0 : volume) * 100)}%`}
        min={0}
        max={1}
        step={0.05}
        value={silent ? 0 : volume}
        onChange={(event) => video && setVolume(video, event.target.valueAsNumber)}
        onKeyDown={(event) => {
          const step = LEVEL_KEYS[event.key];
          if (video && step) setVolume(video, step(silent ? 0 : volume));
        }}
        className={cn(
          'invisible absolute bottom-full left-1/2 mb-2 h-11 w-32 -translate-x-1/2 rounded-full bg-black/75 px-4 accent-white opacity-0 backdrop-blur-md transition-all duration-200',
          '@min-[44rem]:static @min-[44rem]:mb-0 @min-[44rem]:h-9 @min-[44rem]:w-0 @min-[44rem]:translate-x-0 @min-[44rem]:bg-transparent @min-[44rem]:px-0 @min-[44rem]:backdrop-blur-none',
          'group-focus-within/volume:visible group-focus-within/volume:opacity-100 group-hover/volume:visible group-hover/volume:opacity-100',
          '@min-[44rem]:group-focus-within/volume:mr-3 @min-[44rem]:group-focus-within/volume:w-20 @min-[44rem]:group-hover/volume:mr-3 @min-[44rem]:group-hover/volume:w-20',
          touched && 'visible opacity-100 @min-[44rem]:mr-3 @min-[44rem]:w-20',
        )}
      />
    </div>
  );
}
