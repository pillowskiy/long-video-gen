import '@fontsource-variable/plus-jakarta-sans';
import '#shared/ui/theme.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '#app/App.tsx';

async function start() {
  // The design fixtures stand in for the API on request, in development only; a build drops them.
  if (import.meta.env.DEV) {
    const fixtures = await import('./dev/fixtures/index.ts');
    fixtures.installIfAsked();
  }

  createRoot(document.querySelector('#root') ?? document.body).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
