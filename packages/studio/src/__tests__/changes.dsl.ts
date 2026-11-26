import type { Description, Reference, Segment } from '#film/description.ts';

/** The idea the scenarios start from. */
export const IDEA = {
  text: 'a fox crosses a frozen river at dawn',
  seconds: 2,
  aspect: '16:9' as const,
};

type Change = (description: Description) => Description;

export const retake =
  (part: string): Change =>
  (description) => ({
    ...description,
    takes: { ...description.takes, [part]: (description.takes[part] ?? 0) + 1 },
  });

export const redraw =
  (text: string): Change =>
  (description) => ({
    ...description,
    storyboard: {
      ...description.storyboard,
      opening: { ...description.storyboard.opening, description: text },
    },
  });

export const rewrite =
  (id: string, change: Partial<Segment>): Change =>
  (description) => ({
    ...description,
    storyboard: {
      ...description.storyboard,
      segments: description.storyboard.segments.map((each) =>
        each.id === id ? { ...each, ...change } : each,
      ),
    },
  });

export const describeAgain =
  (id: string, change: Partial<Reference>): Change =>
  (description) => ({
    ...description,
    bible: {
      ...description.bible,
      references: description.bible.references.map((each) =>
        each.id === id ? { ...each, ...change } : each,
      ),
    },
  });
