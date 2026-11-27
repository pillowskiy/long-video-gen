import { Bug, ChevronFirst, ChevronLast, RectangleHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '#shared/ui/cn.ts';

import { usePlayer } from '../../providers/player.ts';
import { useTheater } from '../../theater.ts';
import { barControl, barPill, barPressed } from './bar.ts';
import { DownloadMenu } from './DownloadMenu.tsx';
import { MoreMenu } from './MoreMenu.tsx';
import { SpeedMenu } from './SpeedMenu.tsx';
import { VolumeControl } from './VolumeControl.tsx';

function BarButton({
  label,
  pressed,
  disabled,
  wide = false,
  className,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  wide?: boolean;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(wide ? barPill : barControl, pressed && barPressed, className)}
    >
      {children}
    </button>
  );
}

/**
 * The player's bar of round glass chips: play, the seams one by one and the time; speed, Debug,
 * sound, the file, theater and full screen. A phone keeps play, the time, speed, sound and full
 * screen, and gathers the rest in one menu, so every chip keeps its 44 px.
 */
export function ControlBar() {
  const { output, debug, toggleDebug, goToSeam } = usePlayer();
  const [theater, toggleTheater] = useTheater();

  return (
    <media-control-bar className="flex w-full items-center gap-1.5 px-3 pb-3">
      <media-play-button notooltip className="film-control" />
      <BarButton label="Previous seam ( [ )" className="max-sm:hidden" onClick={() => goToSeam(-1)}>
        <ChevronFirst />
      </BarButton>
      <BarButton label="Next seam ( ] )" className="max-sm:hidden" onClick={() => goToSeam(1)}>
        <ChevronLast />
      </BarButton>
      <media-time-display showduration notooltip className="film-time" />
      <span className="flex-1" />
      <SpeedMenu />
      <BarButton
        label="Debug ( d ): the debug film and its measures"
        pressed={debug}
        disabled={!output.debug}
        wide
        className="max-sm:hidden"
        onClick={toggleDebug}
      >
        <Bug />
        Debug
      </BarButton>
      <VolumeControl />
      <span className="max-sm:hidden">
        <DownloadMenu />
      </span>
      <span className="max-lg:hidden">
        <BarButton label="Theater ( t )" pressed={theater} onClick={toggleTheater}>
          <RectangleHorizontal />
        </BarButton>
      </span>
      <MoreMenu />
      <media-fullscreen-button notooltip className="film-control" />
    </media-control-bar>
  );
}
