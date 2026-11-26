import { describe, expect, test } from 'vitest';

import { checkProfile } from '#models/profile.ts';

import { falProfiles } from '../profiles.ts';

describe('the fal profiles', () => {
  test.each(falProfiles.map((profile) => [profile.name, profile] as const))(
    '%s is usable',
    (_name, profile) => {
      expect(checkProfile(profile)).toEqual([]);
    },
  );
});
