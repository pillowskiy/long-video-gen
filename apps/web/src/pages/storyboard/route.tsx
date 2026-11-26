import type { RouteObject } from 'react-router';

import { DescribedFilmLayout } from '#features/films/layouts/DescribedFilmLayout.tsx';
import { MoneyLine } from '#features/render/components/MoneyLine/index.ts';

import { StoryboardPage } from './StoryboardPage.tsx';

export const storyboardRoutes: RouteObject[] = [
  {
    element: <DescribedFilmLayout money={<MoneyLine />} />,
    children: [{ path: 'films/:id/storyboard', element: <StoryboardPage /> }],
  },
];
