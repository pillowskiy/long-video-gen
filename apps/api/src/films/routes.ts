import { zValidator } from '@hono/zod-validator';
import {
  type Description,
  descriptionSchema,
  type FilmView,
  type Idea,
  ideaSchema,
  type Micros,
  type Profile,
  type Quote,
  type StepKey,
} from '@long-video/studio';
import { Hono } from 'hono';
import { z } from 'zod';

import { refuseInvalid } from '../http.ts';
import type { FilmSummary } from './summary.ts';

/** What the person reads of a film, by request or as it changes. */
export type FilmBody = { id: string; description: Description | null; view: FilmView };

/** What the film routes ask of films. A film never started is `NotFound`; a refused command is a `Refusal`. */
export interface FilmUseCases {
  /** Starts a film from an idea, the writer drafting it within the budget; gives its id. */
  start(idea: Idea, profile: Profile, budget: Micros): Promise<string>;
  /** Every film as a list shows it, the most recently changed first. */
  list(): Promise<FilmSummary[]>;
  read(id: string): Promise<FilmBody>;
  /** What a description would make again and what it costs, applying nothing. */
  quote(id: string, description: Description): Promise<{ affects: StepKey[]; quote: Quote }>;
  /** Applies a description priced on `expectedVersion`; on an older one it is refused with its price now. */
  revise(id: string, description: Description, expectedVersion: number): Promise<FilmBody>;
  /** Starts the writer again on its next take, for a film whose draft did not come. */
  redraft(id: string, budget: Micros): Promise<void>;
  /** Settles a step whose outcome is unknown, as the person found it on the provider's bill. */
  resolve(id: string, key: StepKey, charged: boolean): Promise<FilmBody>;
}

/** The profiles a film may be made with, by name. */
export interface ProfileLookup {
  find(name: string): Profile | undefined;
}

const micros = z.number().int().nonnegative();

export function filmRoutes({ films, profiles }: { films: FilmUseCases; profiles: ProfileLookup }) {
  const profile = z.string().transform((name, context): Profile => {
    const found = profiles.find(name);
    if (!found) {
      context.addIssue({ code: 'custom', message: `there is no profile named ${name}` });
      return z.NEVER;
    }
    return found;
  });
  const start = z.object({ idea: ideaSchema, profile, budget: micros });
  const revision = z.object({
    description: descriptionSchema,
    expectedVersion: z.number().int().nonnegative(),
  });

  return new Hono()
    .post('/', zValidator('json', start, refuseInvalid), async (c) => {
      const { idea, profile, budget } = c.req.valid('json');
      const id = await films.start(idea, profile, budget);
      return c.json({ id }, 202);
    })
    .get('/', async (c) => {
      const list = await films.list();
      return c.json(list, 200);
    })
    .get('/:id', async (c) => {
      const film = await films.read(c.req.param('id'));
      return c.json(film, 200);
    })
    .post(
      '/:id/quote',
      zValidator('json', z.object({ description: descriptionSchema }), refuseInvalid),
      async (c) => {
        const { description } = c.req.valid('json');
        const priced = await films.quote(c.req.param('id'), description);
        return c.json(priced, 200);
      },
    )
    .post('/:id/revisions', zValidator('json', revision, refuseInvalid), async (c) => {
      const { description, expectedVersion } = c.req.valid('json');
      const film = await films.revise(c.req.param('id'), description, expectedVersion);
      return c.json(film, 200);
    })
    .post(
      '/:id/redraft',
      zValidator('json', z.object({ budget: micros }), refuseInvalid),
      async (c) => {
        await films.redraft(c.req.param('id'), c.req.valid('json').budget);
        return c.body(null, 202);
      },
    )
    .post(
      '/:id/steps/:key/resolve',
      zValidator('json', z.object({ charged: z.boolean() }), refuseInvalid),
      async (c) => {
        const { id, key } = c.req.param();
        const film = await films.resolve(id, key, c.req.valid('json').charged);
        return c.json(film, 200);
      },
    );
}
