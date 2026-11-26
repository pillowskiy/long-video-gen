import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, useRoutes } from 'react-router';

import { ApiError } from '#shared/api/http.ts';
import { ToastProvider } from '#shared/ui/Toast/index.ts';

import { routes } from './routes.tsx';

const client = new QueryClient({
  defaultOptions: {
    // The API's refusals are answers, not outages; only a failed connection is tried again.
    queries: { retry: (count, error) => !(error instanceof ApiError) && count < 2 },
  },
});

function Pages() {
  return useRoutes(routes);
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Pages />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
