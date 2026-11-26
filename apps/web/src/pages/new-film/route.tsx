import type { RouteObject } from 'react-router';

import { NewFilmPage } from './NewFilmPage.tsx';

export const newFilmRoutes: RouteObject[] = [{ index: true, element: <NewFilmPage /> }];
