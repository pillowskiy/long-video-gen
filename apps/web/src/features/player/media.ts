// The video element is the browser's, not React's: moving it happens here, outside rendering.

/** The speeds the player offers; a seam is looked at a quarter speed. */
export const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

/** Moves the video to a moment, within the film, and says where it landed. */
export function seekTo(video: HTMLVideoElement, seconds: number, duration: number): number {
  video.currentTime = Math.min(duration, Math.max(0, seconds));
  return video.currentTime;
}

/** Plays the film from a moment, as "Play from here" asks. */
export function playFrom(video: HTMLVideoElement, seconds: number, duration: number) {
  seekTo(video, seconds, duration);
  void video.play();
}

export function play(video: HTMLVideoElement) {
  void video.play();
}

/** Stops the video still on a moment, when the person holds on a seam to look at it. */
export function holdAt(video: HTMLVideoElement, seconds: number) {
  video.pause();
  video.currentTime = seconds;
}

/** Sets the level; any level above silence also lifts the mute. */
export function setVolume(video: HTMLVideoElement, volume: number) {
  video.volume = Math.min(1, Math.max(0, volume));
  video.muted = volume === 0;
}

export function toggleMuted(video: HTMLVideoElement) {
  video.muted = !video.muted;
}

export function setRate(video: HTMLVideoElement, rate: number) {
  video.playbackRate = rate;
}

/** Gives back what the person left the player at; what was not kept stays as the browser has it. */
export function restore(
  video: HTMLVideoElement,
  kept: { volume: number | undefined; muted: boolean; rate: number | undefined },
) {
  if (kept.volume !== undefined) video.volume = kept.volume;
  video.muted = kept.muted;
  if (kept.rate !== undefined) video.playbackRate = kept.rate;
}

/** One speed slower or faster than now, within those offered. */
export function stepRate(video: HTMLVideoElement, direction: 1 | -1) {
  const at = RATES.indexOf(video.playbackRate);
  const next = RATES[Math.min(RATES.length - 1, Math.max(0, (at < 0 ? 3 : at) + direction))];
  if (next !== undefined) video.playbackRate = next;
}
