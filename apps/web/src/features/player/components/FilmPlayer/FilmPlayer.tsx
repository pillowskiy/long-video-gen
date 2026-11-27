import 'media-chrome/dist/media-controller.js';
import 'media-chrome/dist/media-control-bar.js';
import 'media-chrome/dist/media-play-button.js';
import 'media-chrome/dist/media-time-display.js';
import 'media-chrome/dist/media-fullscreen-button.js';

import type { KeyboardEvent } from 'react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { aspectClass } from '#shared/ui/aspect.ts';
import { cn } from '#shared/ui/cn.ts';

import { usePlayerMemory } from '../../hooks/usePlayerMemory.ts';
import { stepRate } from '../../media.ts';
import { usePlayer } from '../../providers/player.ts';
import { useTheater } from '../../theater.ts';
import { MeasuresChart } from '../MeasuresChart/index.ts';
import { Scrubber } from '../Scrubber/index.ts';
import { ControlBar } from './ControlBar.tsx';
import { PlayGlyph } from './PlayGlyph.tsx';
import { ShortcutsHelp } from './ShortcutsHelp.tsx';

/**
 * The joined film in a player whose scrubber is its parts, every seam marked by its verdict. The
 * player's own shortcuts play, seek, mute and fill the screen; these add what a seam needs.
 */
export function FilmPlayer() {
  const { description } = useFilmOnShow();
  const {
    video,
    attach,
    source,
    debug,
    help,
    setHelp,
    setPlayhead,
    stepFrames,
    goToSeam,
    toggleDebug,
  } = usePlayer();
  usePlayerMemory(video);
  const [, toggleTheater] = useTheater();

  const keys: Record<string, () => void> = {
    ',': () => stepFrames(-1),
    '.': () => stepFrames(1),
    '[': () => goToSeam(-1),
    ']': () => goToSeam(1),
    '<': () => video && stepRate(video, -1),
    '>': () => video && stepRate(video, 1),
    d: toggleDebug,
    t: toggleTheater,
    '?': () => setHelp(!help),
  };
  const press = (event: KeyboardEvent) => {
    const action = keys[event.key];
    if (!action || event.metaKey || event.ctrlKey || event.altKey) return;

    event.preventDefault();
    action();
  };

  return (
    <div className="flex flex-col gap-6">
      <media-controller
        hotkeys="noarrowup noarrowdown noshift+/ no< no>"
        onKeyDown={press}
        className={cn(
          'film-player block w-full overflow-hidden bg-black sm:rounded-card',
          !debug && aspectClass[description.idea.aspect],
        )}
      >
        <video
          slot="media"
          ref={attach}
          src={source}
          preload="metadata"
          playsInline
          onTimeUpdate={(event) => setPlayhead(event.currentTarget.currentTime)}
          onSeeked={(event) => setPlayhead(event.currentTarget.currentTime)}
          // The debug film's own panel of measures is its bottom rows, so the bar sits below it.
          className={debug ? 'mb-18 block h-auto w-full' : 'size-full object-cover object-top'}
        />
        <PlayGlyph />
        <div className="@container w-full self-stretch bg-linear-to-t from-black/50 to-transparent pt-10">
          <Scrubber />
          <ControlBar />
        </div>
      </media-controller>

      {debug && <MeasuresChart />}
      <ShortcutsHelp />
    </div>
  );
}
