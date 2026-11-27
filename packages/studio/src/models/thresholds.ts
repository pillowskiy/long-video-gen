/**
 * How seams and parts are judged. A seam is judged against what the same film does inside its
 * parts, never against a fixed number alone; each floor keeps a still shot's tiny changes quiet.
 */
export type Thresholds = {
  /** Frames on each side of a seam that a speed is averaged over, about half a second. */
  window: number;
  /** The step of the mean speed at a seam, in percent, against the film's inside steps at a quantile. */
  speed: { quantile: number; floor: number };
  /** What motion cannot explain at a seam against its neighbourhood, against the inside at a quantile. */
  snap: { quantile: number; floor: number };
  /** How much more one frame changes than its neighbours, and by how much at the least. */
  pop: { ratio: number; floor: number };
  /** A frame that changes less than this share of either neighbour, while both change at least `floor`. */
  doubled: { ratio: number; floor: number };
  /** How far the sound may dip at a seam below its level around it, in dB. */
  dip: number;
  /** How far the sound's level may step up or down across a seam, half a second each side, in dB. */
  step: number;
  /** The step of the sound's spectrum at a seam, in dB, against the film's inside steps at a quantile. */
  texture: { quantile: number; floor: number };
  /** How much the detail may step at a seam, in percent. */
  detail: number;
  /** How much a part's camera speed may swing over its half seconds, in percent of its mean. */
  swing: number;
  /** How far, in dB, a part's quietest frames (at a quantile) may lie below the other parts'. */
  silence: { quantile: number; below: number };
};

export const thresholdDefaults: Thresholds = {
  window: 12,
  speed: { quantile: 0.95, floor: 10 },
  snap: { quantile: 0.99, floor: 1.2 },
  pop: { ratio: 1.6, floor: 1 },
  // A cadence that halves fades in and out over a few frames, so a half-repeated frame counts too.
  doubled: { ratio: 0.65, floor: 1 },
  dip: 15,
  // Not calibrated yet: two seams a person heard jump stepped up 3 and 5 dB, read over 50 ms.
  step: 4,
  texture: { quantile: 0.95, floor: 3 },
  detail: 10,
  // Not calibrated yet: the parts a person saw as jerky swung 48 to 79%.
  swing: 40,
  // A part that lost the bed of sound sat 20 dB under the others; parts that kept it, within 5.
  silence: { quantile: 0.1, below: 8 },
};
