import { Hono } from 'hono';

/** A profile as the person chooses it: its name, its picture and segment length, and its models. */
export type ProfileCard = {
  name: string;
  height: number;
  segment: number;
  models: { writer: string; reference: string; keyframe: string; segment: string };
};

/** The profiles a person may choose from. */
export interface ProfileCatalog {
  list(): ProfileCard[];
}

export function profileRoutes({ profiles }: { profiles: ProfileCatalog }) {
  return new Hono().get('/', (c) => c.json(profiles.list(), 200));
}
