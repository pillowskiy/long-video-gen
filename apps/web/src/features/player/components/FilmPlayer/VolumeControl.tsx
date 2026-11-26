import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';

import { cn } from '#shared/ui/cn.ts';

import { useMediaValue } from '../../hooks/useMediaValue.ts';
import { setVolume, toggleMuted } from '../../media.ts';
import { usePlayer } from '../../providers/player.ts';

/**
 * The sound: a speaker whose icon follows the level, muting on a click or `m`, and a slider that
 * opens on hover or focus, or on a tap where there is no hover: beside it where the bar has room,
 * above it on a phone, so the bar never overflows.
 */
export function VolumeControl() {
  const { video } = usePlayer();
  const volume = useMediaValue(video, 'volumechange', (element) => element.volume, 1);
  const muted = useMediaValue(video, 'volumechange', (element) => element.muted, false);
  const [touched, setTouched] = useState(false);

  const silent = muted || volume === 0;
  const Icon = silent ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className="group/volume relative flex items-center"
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
        className="flex h-9 items-center rounded-control px-2.5 text-white/90 transition-colors hover:bg-white/10 [&_svg]:size-[18px]"
      >
        <Icon />
      </button>
      <input
        type="range"
        aria-label="Volume"
        aria-valuetext={`${Math.round((silent ? 0 : volume) * 100)}%`}
        min={0}
        max={1}
        step={0.05}
        value={silent ? 0 : volume}
        onChange={(event) => video && setVolume(video, event.target.valueAsNumber)}
        className={cn(
          'pointer-events-none absolute bottom-full left-1/2 mb-2 h-9 w-28 -translate-x-1/2 rounded-control bg-black/80 px-3 accent-white opacity-0 transition-all duration-200',
          'sm:pointer-events-auto sm:static sm:mb-0 sm:w-0 sm:translate-x-0 sm:bg-transparent sm:px-0',
          'group-focus-within/volume:pointer-events-auto group-focus-within/volume:opacity-100 group-hover/volume:pointer-events-auto group-hover/volume:opacity-100',
          'sm:group-focus-within/volume:mr-1 sm:group-focus-within/volume:w-20 sm:group-hover/volume:mr-1 sm:group-hover/volume:w-20',
          touched && 'pointer-events-auto opacity-100 sm:mr-1 sm:w-20',
        )}
      />
    </div>
  );
}
