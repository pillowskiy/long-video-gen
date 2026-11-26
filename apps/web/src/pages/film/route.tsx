import type { RouteObject } from 'react-router';

import { DescribedFilmLayout } from '#features/films/layouts/DescribedFilmLayout.tsx';
import { MoneyLine } from '#features/render/components/MoneyLine/index.ts';

import { FilmLanding } from './FilmLanding.tsx';
import { FilmPage } from './FilmPage.tsx';

export const filmRoutes: RouteObject[] = [
  { path: 'films/:id', element: <FilmLanding /> },
  {
    element: <DescribedFilmLayout money={<MoneyLine />} />,
    children: [{ path: 'films/:id/film', element: <FilmPage /> }],
  },
];
