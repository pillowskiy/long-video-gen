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
