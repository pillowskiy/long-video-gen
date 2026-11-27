import type { SeamVerdict } from '#shared/api/contract.ts';

/** A seam's check as the person reads it: its name, its unit, and what it means in plain words. */
export type CheckWords = {
  name: keyof SeamVerdict['checks'];
  label: string;
  unit: '%' | '×' | 'dB';
  means: string;
};

// The units follow the composer's measures (docs/evidence/seams); the words are the owner's, but
// the sound texture's and the sound level step's, written from the judge's own account of them.
export const checkWords: CheckWords[] = [
  {
    name: 'camera',
    label: 'Camera speed step',
    unit: '%',
    means:
      "How much the camera's average speed over half a second changes across the seam, against what this film does inside its parts. A big step reads as a jerk of the camera.",
  },
  {
    name: 'subject',
    label: 'Subject speed step',
    unit: '%',
    means:
      "The same for the subject's speed against the camera: the character suddenly speeds up or slows down.",
  },
  {
    name: 'snap',
    label: 'Snap',
    unit: '×',
    means:
      'How much of the picture motion cannot explain at the seam, against the frames around it: a pose or an object redrawn.',
  },
  {
    name: 'pop',
    label: 'One-frame pop',
    unit: '×',
    means: 'One frame that changes far more than its neighbours: a flash or a jump.',
  },
  {
    name: 'sound',
    label: 'Sound dip',
    unit: 'dB',
    means: 'How far the sound falls at the seam below its surroundings: a hole in the sound.',
  },
  {
    name: 'level',
    label: 'Sound level step',
    unit: 'dB',
    means:
      'How much louder or quieter the sound is over the half second after the seam than over the half second before: the sound jumps up or drops.',
  },
  {
    name: 'texture',
    label: 'Sound texture step',
    unit: 'dB',
    means:
      'How much the colour of the sound changes across the seam, its lows against its highs with loudness set aside, against what this film does inside its parts: the room or the rain sounds different.',
  },
  {
    name: 'detail',
    label: 'Detail step',
    unit: '%',
    means: 'The change of sharpness across the seam: a visible jump in quality.',
  },
];

export const judgedAgainst =
  "The limits are relative to the film itself: what it does inside its parts, with a floor for still shots, where tiny changes would look large. They are not yet calibrated against a person's eye.";

const number = (value: number) => (Math.abs(value) < 10 ? value.toFixed(2) : value.toFixed(1));

/** A measure with its unit: "0.80 %", "0.98×", "15.0 dB". */
export const withUnit = (value: number, unit: CheckWords['unit']) =>
  unit === '×' ? `${number(value)}×` : `${number(value)} ${unit}`;
