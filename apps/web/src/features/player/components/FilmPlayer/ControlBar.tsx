import { Bug, ChevronFirst, ChevronLast, RectangleHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '#shared/ui/cn.ts';

import { usePlayer } from '../../providers/player.ts';
import { useTheater } from '../../theater.ts';
import { DownloadMenu } from './DownloadMenu.tsx';
import { SpeedMenu } from './SpeedMenu.tsx';
import { VolumeControl } from './VolumeControl.tsx';

function BarButton({
  label,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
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
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-control px-2.5 text-[13px] font-semibold text-white/90 transition-colors hover:bg-white/10 active:bg-white/20 [&_svg]:size-[18px]',
        pressed && 'bg-white/15 text-primary',
      )}
    >
      {children}
    </button>
  );
}

/**
 * The player's bar, inset from its rounded corners: play, the seams one by one, time; speed,
 * Debug, sound and full screen. Every control has the radius of the scale's controls.
 */
export function ControlBar() {
  const { output, debug, toggleDebug, goToSeam } = usePlayer();
  const [theater, toggleTheater] = useTheater();

  return (
    <media-control-bar className="flex w-full items-center gap-0.5 px-2 pb-2">
      <media-play-button notooltip className="film-control" />
      <BarButton label="Previous seam ( [ )" onClick={() => goToSeam(-1)}>
        <ChevronFirst />
      </BarButton>
      <BarButton label="Next seam ( ] )" onClick={() => goToSeam(1)}>
        <ChevronLast />
      </BarButton>
      <media-time-display showduration notooltip className="film-control" />
      <span className="flex-1" />
      <SpeedMenu />
      <BarButton
        label="Debug ( d ): the debug film and its measures"
        pressed={debug}
        disabled={!output.debug}
        onClick={toggleDebug}
      >
        <Bug />
        <span className="max-sm:hidden">Debug</span>
      </BarButton>
      <VolumeControl />
      <DownloadMenu />
      <span className="max-lg:hidden">
        <BarButton label="Theater ( t )" pressed={theater} onClick={toggleTheater}>
          <RectangleHorizontal />
        </BarButton>
      </span>
      <media-fullscreen-button notooltip className="film-control" />
    </media-control-bar>
  );
}
