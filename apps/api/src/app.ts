import { Hono } from 'hono';

import type { AssetFiles } from './assets/files.ts';
import { assetRoutes } from './assets/routes.ts';
import { filmRoutes, type FilmUseCases, type ProfileLookup } from './films/routes.ts';
import { errorHandler, notFound } from './http.ts';
import type { Logger } from './logger.ts';
import { type ProfileCatalog, profileRoutes } from './profiles/routes.ts';
import { renderRoutes, type RenderUseCases } from './renders/routes.ts';
import { type FilmChanges, streamRoutes } from './stream/routes.ts';

/** What the routes call, each part the interface its routes declare; `compose` builds it. */
export type Services = {
  films: FilmUseCases & FilmChanges;
  renders: RenderUseCases;
  profiles: ProfileLookup & ProfileCatalog;
  assets: AssetFiles;
  logger: Logger;
};

/** The HTTP surface: one sub-app per resource, each given only the services it calls. */
export function createApp({ films, renders, profiles, assets, logger }: Services) {
  return new Hono()
    .onError(errorHandler(logger))
    .notFound(notFound)
    .basePath('/api')
    .route('/films', filmRoutes({ films, profiles }))
    .route('/films', renderRoutes({ renders }))
    .route('/films', streamRoutes({ films, logger }))
    .route('/profiles', profileRoutes({ profiles }))
    .route('/assets', assetRoutes({ assets }));
}

/** The routes' types, for a typed `hc` client in the web. */
export type AppType = ReturnType<typeof createApp>;

export type { FilmBody } from './films/routes.ts';
export type { FilmSummary } from './films/summary.ts';
export type { ErrorBody } from './http.ts';
export type { ProfileCard } from './profiles/routes.ts';
