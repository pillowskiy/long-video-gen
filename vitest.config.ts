import { defineConfig } from 'vitest/config';

export default defineConfig({
  // In the main checkout, watch mode would otherwise follow every agent's worktree inside it.
  server: { watch: { ignored: ['**/.claude/**'] } },
  test: {
    include: ['packages/*/src/**/*.spec.ts', 'apps/*/src/**/*.spec.ts'],
    // The scaffold has no code yet; the first scenario lands with the first package.
    passWithNoTests: true,
    restoreMocks: true,
  },
});
