import { Outlet, type RouteObject } from 'react-router';

import { newFilmRoutes } from '#pages/new-film/route.tsx';
import { storyboardRoutes } from '#pages/storyboard/route.tsx';

import { Shell } from './Shell/index.ts';

/** Each page declares its own routes; the app only gathers them inside the shell. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <Shell>
        <Outlet />
      </Shell>
    ),
    children: [...newFilmRoutes, ...storyboardRoutes],
  },
];
