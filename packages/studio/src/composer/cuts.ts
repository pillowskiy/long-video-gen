import type { Cut, Join } from '#codec.ts';
import type { Probe } from '#film/events.ts';

export type Clip = { path: string; probe: Probe };

const even = (pixels: number) => pixels - (pixels % 2);

/**
 * How continuations join: every clip whole and cropped in the middle to the frame they all share,
 * each later clip without what repeats the clip before, and each clip's sound on its picture's
 * timeline. Also the film's frame where each clip starts.
 */
export function cutsFor(clips: Clip[], repeats: number): { join: Join; starts: number[] } {
  const [opening] = clips;
  if (!opening) throw new Error('a film needs at least one clip');

  const { fps } = opening.probe;
  const width = even(Math.min(...clips.map((clip) => clip.probe.width)));
  const height = even(Math.min(...clips.map((clip) => clip.probe.height)));
  const heard = clips.every((clip) => clip.probe.sound > 0);
  // A continuation opens on the frame the clip before ended on, unless its model repeats more.
  const repeated = Math.max(1, Math.round(repeats * fps));

  const cuts: Cut[] = [];
  const starts: number[] = [];
  let frame = 0;
  for (const [index, clip] of clips.entries()) {
    const before = clips[index - 1];
    const drop = before ? repeated : 0;
    // A clip's sound ends a little before its picture, so the next sound starts that much earlier.
    const silent = before ? before.probe.frames / before.probe.fps - before.probe.sound / 1000 : 0;
    // Some encoders leave padding after a sound's last sample; the length the clip declares ends it.
    const sound = { from: Math.max(0, drop / fps - silent), to: clip.probe.sound / 1000 };

    cuts.push({ path: clip.path, drop, sound });
    starts.push(frame);
    frame += Math.round((clip.probe.frames * fps) / clip.probe.fps) - drop;
  }

  return { join: { cuts, width, height, fps, sound: heard }, starts };
}
