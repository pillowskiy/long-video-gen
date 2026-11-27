import { Bug, ChevronFirst, ChevronLast, RectangleHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '#shared/ui/cn.ts';

import { usePlayer } from '../../providers/player.ts';
import { useTheater } from '../../theater.ts';
import { barChip } from './bar.ts';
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
      className={cn(barChip({ pill: wide, look: pressed ? 'on' : 'glass' }), className)}
    >
      {children}
    </button>
  );
}

/**
 * The player's bar of round glass chips: play, the seams one by one, the time, speed, Debug and
 * sound; then the file, theater and full screen. The sound opens into the free space between, so
 * nothing moves under the pointer. A bar with no room for them all, on a phone or beside the
 * inspector, keeps play, the time, speed, sound and full screen, and gathers the rest in one menu;
 * the room is the bar's own, since the page's columns, not the screen, decide it.
 */
export function ControlBar() {
  const { output, debug, toggleDebug, goToSeam } = usePlayer();
  const [theater, toggleTheater] = useTheater();

  return (
    <media-control-bar className="flex w-full items-center gap-1.5 px-3 pb-3">
      <media-play-button notooltip className="film-control" />
      <BarButton
        label="Previous seam ( [ )"
        className="@max-[38rem]:hidden"
        onClick={() => goToSeam(-1)}
      >
        <ChevronFirst />
      </BarButton>
      <BarButton
        label="Next seam ( ] )"
        className="@max-[38rem]:hidden"
        onClick={() => goToSeam(1)}
      >
        <ChevronLast />
      </BarButton>
      <media-time-display showduration notooltip className="film-time" />
      <SpeedMenu />
      <BarButton
        label="Debug ( d ): the debug film and its measures"
        pressed={debug}
        disabled={!output.debug}
        wide
        className="@max-[38rem]:hidden"
        onClick={toggleDebug}
      >
        <Bug />
        Debug
      </BarButton>
      <VolumeControl />
      <span className="flex-1" />
      <span className="@max-[38rem]:hidden">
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
