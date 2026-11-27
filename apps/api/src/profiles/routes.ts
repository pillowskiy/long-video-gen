import { Hono } from 'hono';

import type { ProfileCard } from '../types.ts';

/** The profiles a person may choose from. */
export interface ProfileCatalog {
  list(): ProfileCard[];
}

export function profileRoutes({ profiles }: { profiles: ProfileCatalog }) {
  return new Hono().get('/', (c) => c.json(profiles.list(), 200));
}
