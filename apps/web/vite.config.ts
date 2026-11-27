import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        // A stream cut off by the API stopping is ended here too, as a production proxy does, so the page reconnects.
        configure: (proxy) =>
          proxy.on('proxyRes', (upstream, _request, response) =>
            upstream.on('close', () => {
              const cut = !upstream.complete;
              if (cut) response.destroy();
            }),
          ),
      },
    },
  },
});
