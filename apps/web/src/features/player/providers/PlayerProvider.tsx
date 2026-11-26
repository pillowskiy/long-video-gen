import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import type { JoinedFilm } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';

import { useSelectedSeam } from '../hooks/useSelectedSeam.ts';
import { holdAt, seekTo } from '../media.ts';
import { seamFrom, seamsOn, toTimeline } from '../timeline.ts';
import { PlayerContext, PlayheadContext } from './player.ts';

/** Holds the player of a joined film for the page, so its controls and panels share one film. */
export function PlayerProvider({ output, children }: { output: JoinedFilm; children: ReactNode }) {
  const { description } = useFilmOnShow();
  const { selected: selectedSeam, select: selectSeam } = useSelectedSeam();
  const [video, attach] = useState<HTMLVideoElement | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [debug, setDebug] = useState(false);
  const [help, setHelp] = useState(false);

  const player = useMemo(() => {
    const { fps, frames } = output.probe;
    const duration = frames / fps;
    const ids = description.storyboard.segments.map((segment) => segment.id);
    const spans = toTimeline(output.starts, output.probe, ids);
    const seams = seamsOn(spans, output.seams, fps);

    const now = () => video?.currentTime ?? 0;
    const seek = (seconds: number) => {
      if (video) setPlayhead(seekTo(video, seconds, duration));
    };

    return {
      output,
      spans,
      seams,
      fps,
      duration,
      video,
      attach,
      source: assetUrl((debug && output.debug ? output.debug : output.asset).hash),
      debug,
      toggleDebug: () => setDebug((on) => !on && output.debug !== undefined),
      help,
      setHelp,
      seek,
      stepFrames: (count: number) => {
        if (video) holdAt(video, now());
        seek(now() + count / fps);
      },
      goToSeam: (direction: 1 | -1) => {
        const seam = seamFrom(seams, now(), direction);
        if (seam) selectSeam(seam.key);
      },
      selectedSeam,
      selectSeam,
      setPlayhead,
    };
  }, [output, description, video, debug, help, selectedSeam, selectSeam]);

  // A seam opened anywhere, on the scrubber or with `[` and `]`, is shown still on its first frame.
  const openedAt = player.seams.find((seam) => seam.key === selectedSeam)?.time;
  useEffect(() => {
    if (openedAt !== undefined && video) holdAt(video, openedAt);
  }, [openedAt, video]);

  return (
    <PlayerContext value={player}>
      <PlayheadContext value={playhead}>{children}</PlayheadContext>
    </PlayerContext>
  );
}
