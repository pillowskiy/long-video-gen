import { describe, expect, test } from 'vitest';

import { compileContinue } from '#chunking/continue.ts';
import type { Description } from '#film/description.ts';
import { toRemakes } from '#film/remakes.ts';
import { checkProfile } from '#models/profile.ts';

import { h3MaxTurboImageToVideo } from '../models/h3-max-turbo-image-to-video.ts';
import { falProfiles, filmProfile, smokeProfile } from '../profiles.ts';

const part = (id: string) => ({
  id,
  action: 'He pulls the net in, hand over hand.',
  camera: 'a slow push in',
  sound: 'waves under the pier, gulls far off',
  lines: [],
  shows: ['fisherman'],
  seconds: 10,
});

const film: Description = {
  idea: { text: 'an old fisherman mends his net at sunrise', seconds: 45, aspect: '16:9' },
  bible: {
    look: { style: 'warm film', mood: 'calm', camera: 'steady' },
    references: [{ id: 'fisherman', name: 'Fisherman', description: 'an old man in a wool cap' }],
  },
  storyboard: {
    opening: { id: 'k0', description: 'He sits on the pier with his net', shows: ['fisherman'] },
    segments: ['s1', 's2', 's3', 's4', 's5'].map(part),
  },
  takes: {},
};

describe('the fal profiles', () => {
  test.each(falProfiles.map((profile) => [profile.name, profile] as const))(
    '%s is usable',
    (_name, profile) => {
      expect(checkProfile(profile)).toEqual([]);
    },
  );

  test('each has a name of its own', () => {
    const names = falProfiles.map((profile) => profile.name);

    expect(new Set(names).size).toBe(names.length);
  });

  test('a film on H3 Max Turbo continues each segment from the last frame alone', () => {
    const steps = compileContinue(film, filmProfile(h3MaxTurboImageToVideo)).steps;

    const frames = steps.filter((step) => step.kind === 'frame').map((step) => step.key);
    const opened = steps.flatMap((step) =>
      step.kind === 'segment' ? [{ first: step.request.first, motion: step.request.motion }] : [],
    );
    expect(steps.some((step) => step.kind === 'tail' || step.kind === 'sound')).toBe(false);
    expect(opened.slice(1)).toEqual(frames.map((first) => ({ first, motion: undefined })));
  });

  test('the smoke film is opened by reference-to-video, continued by extend, and a part remade in place is shown 2 s of motion or more', () => {
    const parts = ['s1', 's2', 's3', 's4'].map((id) => ({
      ...part(id),
      seconds: smokeProfile.segment,
    }));
    const smoke = { ...film, storyboard: { ...film.storyboard, segments: parts } };

    const made = compileContinue(smoke, smokeProfile).steps;
    const remade = compileContinue(toRemakes(smoke, 's3').inPlace, smokeProfile).steps;

    const segments = made.flatMap((step) => (step.kind === 'segment' ? [step.model] : []));
    const inPlace = remade.filter((step) => step.kind === 'segment' && step.of === 's3').at(-1);
    expect(segments).toEqual([
      'h3-max-reference-to-video',
      'h3-max-extend',
      'h3-max-extend',
      'h3-max-extend',
    ]);
    expect(inPlace?.kind === 'segment' && inPlace.model).toBe('h3-max-reference-to-video');
    // Reference-to-video takes a motion clip and its sound of 2 to 15 s.
    expect(inPlace?.kind === 'segment' && inPlace.request.motion?.seconds).toBeGreaterThanOrEqual(
      2,
    );
  });
});
