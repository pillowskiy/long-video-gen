import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useMediaValue } from '../../hooks/useMediaValue.ts';
import { play } from '../../media.ts';
import { usePlayer, usePlayhead } from '../../providers/player.ts';

const glyph =
  'flex size-16 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md [&_svg]:size-7 [&_svg]:fill-current';

/**
 * The picture's answer to a click, a key or a tap: the glyph of what it did, play or pause, that
 * swells and fades in 400 ms; and, while the film waits at its start, a big play button.
 */
export function PlayGlyph() {
  const { video } = usePlayer();
  const playhead = usePlayhead();
  const paused = useMediaValue(
    video,
    ['play', 'pause', 'emptied'],
    (element) => element.paused,
    true,
  );
  const [flash, setFlash] = useState<{ playing: boolean; at: number }>();

  useEffect(() => {
    if (!video) return;

    const show = (event: Event) =>
      setFlash({ playing: event.type === 'play', at: event.timeStamp });
    video.addEventListener('play', show);
    video.addEventListener('pause', show);
    return () => {
      video.removeEventListener('play', show);
      video.removeEventListener('pause', show);
    };
  }, [video]);

  const waiting = paused && playhead < 0.05;

  return (
    <div slot="centered-chrome" className="pointer-events-none flex items-center justify-center">
      {waiting ? (
        <button
          type="button"
          aria-label="Play"
          onClick={() => video && play(video)}
          className={`${glyph} pointer-events-auto transition-colors hover:bg-black/70`}
        >
          <Play className="ml-1" />
        </button>
      ) : (
        flash && (
          <span
            key={flash.at}
            aria-hidden
            onAnimationEnd={() => setFlash(undefined)}
            className={`${glyph} animate-glyph`}
          >
            {flash.playing ? <Play className="ml-1" /> : <Pause />}
          </span>
        )
      )}
    </div>
  );
}
