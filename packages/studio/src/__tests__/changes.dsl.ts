import type { Description } from '#film/description.ts';

/** The idea the scenarios start from. */
export const IDEA = {
  text: 'a fox crosses a frozen river at dawn',
  seconds: 2,
  aspect: '16:9' as const,
};

export const retake =
  (part: string) =>
  (description: Description): Description => ({
    ...description,
    takes: { ...description.takes, [part]: (description.takes[part] ?? 0) + 1 },
  });

export const redraw =
  (keyframe: string, text: string) =>
  (description: Description): Description => ({
    ...description,
    storyboard: {
      ...description.storyboard,
      keyframes: description.storyboard.keyframes.map((each) =>
        each.id === keyframe ? { ...each, description: text } : each,
      ),
    },
  });
