import { checkProfile, type Profile, quoteSecond } from '@long-video/studio';

import type { ProfileLookup } from '../films/routes.ts';
import type { ProfileCard } from '../types.ts';
import type { ProfileCatalog } from './routes.ts';

/** The profiles this API makes films with, checked once when it starts rather than in a render. */
export class Profiles implements ProfileLookup, ProfileCatalog {
  readonly #byName: Map<string, Profile>;

  constructor(profiles: Profile[]) {
    const problems = profiles.flatMap((profile) =>
      checkProfile(profile).map((problem) => `${profile.name}: ${problem}`),
    );
    if (problems.length > 0) throw new Error(`unusable profiles: ${problems.join('; ')}`);

    this.#byName = new Map(profiles.map((profile) => [profile.name, profile]));
  }

  find(name: string): Profile | undefined {
    return this.#byName.get(name);
  }

  list(): ProfileCard[] {
    return [...this.#byName.values()].map((profile) => {
      const { name, height, segment, least, models } = profile;
      return {
        name,
        height,
        segment,
        least,
        perSecond: quoteSecond(profile),
        // A continuing model that opens on no given frame goes on with the video before it.
        continues: models.segment.frames.first ? 'frame' : 'extend',
        models: {
          writer: models.writer.name,
          reference: models.reference.name,
          keyframe: models.keyframe.name,
          opening: models.opening.name,
          segment: models.segment.name,
        },
      };
    });
  }
}
