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
        path: '^packages/studio/src/(ffmpeg|disk|fal|render|composer|testing)/|^packages/studio/src/studio\\.ts$',
        pathNot: '^packages/studio/src/$1/',
      },
    },
    {
      name: 'tests-stay-out-of-production',
      comment: 'Scenarios, their language and the test doubles are for tests and evals only.',
      severity: 'error',
      from: { pathNot: '/__tests__/|/testing/|\\.spec\\.ts$|^evals/' },
      to: { path: '/__tests__/|/testing/' },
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
