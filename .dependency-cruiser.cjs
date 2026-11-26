/** Boundaries a machine can check, from ARCHITECTURE.md. Package rules join once the package layout is approved. */

module.exports = {
  forbidden: [
    {
      name: 'imports-resolve',
      comment: 'An unresolved import would silently escape every rule below.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-cycles',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'rules-reach-no-io',
      comment:
        'The film, its chunking and its models are pure: they never reach a render, the composer or an adapter.',
      severity: 'error',
      from: { path: '^packages/studio/src/(film|chunking|models)/' },
      to: { path: '^packages/studio/src/(render|composer|ffmpeg|disk|fal|testing)/' },
    },
    {
      name: 'rules-use-no-node-io',
      comment: 'Pure rules may hash, nothing more of Node.',
      severity: 'error',
      from: { path: '^packages/studio/src/(film|chunking|models)/' },
      to: { dependencyTypes: ['core'], pathNot: '^(node:)?crypto$' },
    },
    {
      name: 'adapters-see-only-the-core',
      comment:
        'An adapter implements one interface of the core; it never reaches another adapter or a render.',
      severity: 'error',
      from: { path: '^packages/studio/src/(ffmpeg|disk|fal)/' },
      to: {
        path: '^packages/studio/src/(ffmpeg|disk|fal|render|composer|testing)/',
        pathNot: '^packages/studio/src/$1/',
      },
    },
    {
      name: 'tests-stay-out-of-production',
      comment:
        'Scenarios, their language and the test doubles are for tests and evals only; the API composition root may choose the stand-in provider, for a free demo.',
      severity: 'error',
      from: { pathNot: '/__tests__/|/testing/|\\.spec\\.ts$|^evals/|^apps/api/src/main\\.ts$' },
      to: { path: '/__tests__/|/testing/' },
    },
    {
      name: 'api-services-see-only-interfaces',
      comment:
        'The services of the API depend on interfaces: SQLite stays in its stores, the providers and adapters in the composition. Packages in node_modules are outside the cruise, so Hono and pino are kept out by review.',
      severity: 'error',
      from: {
        path: '^apps/api/src/',
        pathNot:
          '^apps/api/src/(main|compose|app|http)\\.ts$|/routes\\.ts$|/__tests__/|^apps/api/src/store/(database|sqlite-[a-z-]+)\\.ts$',
      },
      to: {
        path: '^(node:)?sqlite$|^packages/studio/src/(fal|ffmpeg|disk|testing)/',
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist|coverage|\\.claude|\\.data)/' },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs'],
    },
  },
};
