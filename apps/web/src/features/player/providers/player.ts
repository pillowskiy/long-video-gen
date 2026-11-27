import { createContext, useContext } from 'react';

import type { JoinedFilm } from '#shared/api/contract.ts';

import type { Seam, Span } from '../timeline.ts';

/**
 * The joined film being played and what the player, its scrubber, its measures and the seam
 * panel share: the film's parts and seams, the debug switch, and the ways to move through it.
 * It changes only when the film, the switch or the open seam does; the playhead is apart.
 */
export type Player = {
  output: JoinedFilm;
  spans: Span[];
  seams: Seam[];
  fps: number;
  duration: number;
  /** The video element, once mounted; moved only through `media.ts`. */
  video: HTMLVideoElement | null;
  /** Hands the player its video element as it mounts. */
  attach: (element: HTMLVideoElement | null) => void;
  /** The film, or its debug film while Debug is on. */
  source: string;
  debug: boolean;
  toggleDebug: () => void;
  help: boolean;
  setHelp: (open: boolean) => void;
  /** Moves the film to a moment, playing on if it was playing. */
  seek: (seconds: number) => void;
  /** Plays the film from a moment. */
  playFrom: (seconds: number) => void;
  stepFrames: (count: number) => void;
  /** Opens the seam before or after the playhead and moves the film to it, playing on if playing. */
  goToSeam: (direction: 1 | -1) => void;
  selectedSeam: string | undefined;
  /** Opens a seam's checks and moves the film to it; the film keeps playing if it was. */
  openSeam: (seam: string) => void;
  /** Stops the film still on a seam's frame, to look at it. */
  holdSeam: (seam: string) => void;
  selectSeam: (seam: string | undefined) => void;
  /** Where the film is, told by the video as it plays. */
  setPlayhead: (seconds: number) => void;
};

export const PlayerContext = createContext<Player | null>(null);

/** Where the film is, in seconds; it changes several times a second, so it has a context of its own. */
export const PlayheadContext = createContext(0);

export function usePlayer(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('usePlayer is used outside a PlayerProvider');

  return player;
}

export const usePlayhead = () => useContext(PlayheadContext);
