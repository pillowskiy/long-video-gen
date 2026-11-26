import { Outlet, type RouteObject } from 'react-router';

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
    children: [],
  },
];
