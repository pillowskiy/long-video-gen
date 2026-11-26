import type { Description } from '#film/description.ts';
import type { WriteRequest } from '#film/steps.ts';

/** The draft a stand-in writer gives: enough segments of the profile's length to cover the idea. */
export function draftFor(request: WriteRequest): Description {
  const target = Math.max(request.least, request.idea.seconds);
  const count = Math.max(1, Math.ceil(target / request.segment));
  const seconds = Math.min(
    request.limits.max,
    Math.max(request.limits.min, Math.ceil(target / count)),
  );

  return {
    idea: request.idea,
    bible: {
      look: { style: 'muted film grain', mood: 'quiet dawn', camera: 'slow dolly forward' },
      references: [
        { id: 'fox', name: 'Fox', description: 'a red fox with a white-tipped tail' },
        { id: 'river', name: 'River', description: 'a frozen river under pale light' },
      ],
    },
    storyboard: {
      opening: {
        id: 'k0',
        description: 'the fox at the edge of the ice, one paw raised',
        shows: ['fox', 'river'],
      },
      segments: Array.from({ length: count }, (_, index) => ({
        id: `s${index + 1}`,
        action: `the fox keeps walking to mark ${index + 1}`,
        camera: 'slow dolly forward',
        sound: 'wind over the ice, paws on snow',
        lines: [],
        shows: ['fox', 'river'],
        seconds,
      })),
    },
    takes: {},
  };
}
