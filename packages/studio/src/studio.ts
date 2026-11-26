import type { Assets } from './assets.ts';
import type { Codec } from './codec.ts';
import { Composer } from './composer/composer.ts';
import type { Engine } from './engine.ts';
import type { Idea } from './film/description.ts';
import type { FilmEvent, Until } from './film/events.ts';
import { Film } from './film/film.ts';
import { checkProfile, type Profile } from './models/profile.ts';
import type { Micros } from './money.ts';
import { type Overrides, withDefaults } from './options.ts';
import { Render, type Workshop } from './render/render.ts';

export type StudioParts = {
  engine: Engine;
  codec: Codec;
  assets: Assets;
  profiles: Profile[];
  options?: Overrides;
};

/**
 * Where films are made: it holds what generates, encodes and keeps files, and the profiles films
 * are made with. It keeps no film; a film is its history, which the caller stores.
 */
export class Studio {
  readonly #workshop: Workshop;
  readonly #profiles: Map<string, Profile>;

  constructor({ engine, codec, assets, profiles, options }: StudioParts) {
    const problems = profiles.flatMap((profile) =>
      checkProfile(profile).map((problem) => `${profile.name}: ${problem}`),
    );
    if (problems.length > 0) throw new Error(`unusable profiles: ${problems.join('; ')}`);

    this.#profiles = new Map(profiles.map((profile) => [profile.name, profile]));
    this.#workshop = {
      engine,
      codec,
      assets,
      composer: new Composer(codec, assets),
      options: withDefaults(options),
    };
  }

  profile(name: string): Profile {
    const profile = this.#profiles.get(name);
    if (!profile) throw new Error(`no profile named ${name}`);

    return profile;
  }

  /** The film a history makes; the history starts with the film's own start. */
  film(history: FilmEvent[]): Film {
    const [start] = history;
    if (start?.type !== 'film-started') throw new Error('a film history starts with film-started');

    return Film.replay(history, this.profile(start.data.profile));
  }

  /** Starts a film: the writer drafts its description from the idea, within a small budget of its own. */
  draft(
    idea: Idea,
    { profile, budget, signal }: { profile: string; budget: Micros; signal?: AbortSignal },
  ): Render {
    const film = Film.blank(this.profile(profile));
    const opening = film.decide({ type: 'draft', idea, profile, budget });
    return new Render(film, opening, this.#workshop, signal);
  }

  render(
    film: Film,
    { budget, until = 'film', signal }: { budget: Micros; until?: Until; signal?: AbortSignal },
  ): Render {
    const opening = film.decide({ type: 'render', budget, until });
    return new Render(film, opening, this.#workshop, signal);
  }

  /** Picks a film's run up where its history ended, after a restart. */
  resume(film: Film, signal?: AbortSignal): Render {
    return new Render(film, [], this.#workshop, signal);
  }
}
