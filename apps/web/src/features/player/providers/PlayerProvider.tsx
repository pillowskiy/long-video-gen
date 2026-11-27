import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';
import type { JoinedFilm } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';

import { useSelectedSeam } from '../hooks/useSelectedSeam.ts';
import { holdAt, playFrom, seekTo } from '../media.ts';
import { seamFrom, seamsOn, toTimeline } from '../timeline.ts';
import { PlayerContext, PlayheadContext } from './player.ts';

/** Holds the player of a joined film for the page, so its controls and panels share one film. */
export function PlayerProvider({ output, children }: { output: JoinedFilm; children: ReactNode }) {
  const { description } = useFilmOnShow();
  const { selected: selectedSeam, select: selectSeam } = useSelectedSeam();
  const { selected: selectedPart } = useSelectedPart();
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
    const seamTime = (key: string) => seams.find((seam) => seam.key === key)?.time;
    const openSeam = (key: string) => {
      selectSeam(key);
      const time = seamTime(key);
      if (time !== undefined) seek(time);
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
      playFrom: (seconds: number) => {
        if (video) playFrom(video, seconds, duration);
      },
      stepFrames: (count: number) => {
        if (video) holdAt(video, now());
        seek(now() + count / fps);
      },
      goToSeam: (direction: 1 | -1) => {
        const seam = seamFrom(seams, now(), direction);
        if (seam) openSeam(seam.key);
      },
      selectedSeam,
      openSeam,
      holdSeam: (key: string) => {
        const time = seamTime(key);
        if (video && time !== undefined) holdAt(video, time);
      },
      selectSeam,
      setPlayhead,
    };
  }, [output, description, video, debug, help, selectedSeam, selectSeam]);

  // A part opened anywhere, on the filmstrip or by a link, moves the film to its start; the film
  // plays on if it was playing and stays still if it was not.
  const partStart = player.spans.find((span) => span.id === selectedPart)?.start;
  useEffect(() => {
    if (partStart !== undefined && video) seekTo(video, partStart, player.duration);
  }, [partStart, video, player.duration]);

  return (
    <PlayerContext value={player}>
      <PlayheadContext value={playhead}>{children}</PlayheadContext>
    </PlayerContext>
  );
}
