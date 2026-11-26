import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    // Agents keep worktrees and their own files in .claude; .data holds generated media and the database.
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/*.tsbuildinfo',
      '.claude/**',
      '**/.data/**',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // An awaited value is a named step before it is used: never an operand, a condition, an
    // argument or the object of a read; `expect(await ...)` is a test's one exception.
    files: ['**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            ':matches(BinaryExpression, LogicalExpression, ConditionalExpression, UnaryExpression, TemplateLiteral) > AwaitExpression',
          message: 'Name the awaited value first, then use it.',
        },
        {
          selector:
            ':matches(IfStatement, WhileStatement, DoWhileStatement, ForStatement) > AwaitExpression.test',
          message: 'Name the awaited check first, then branch on it.',
        },
        {
          selector: 'MemberExpression > AwaitExpression.object',
          message: 'Name the awaited value first, then read from it.',
        },
        {
          selector:
            ':matches(CallExpression:not([callee.name="expect"]), NewExpression) > AwaitExpression.arguments',
          message: 'Name the awaited value first, then pass it.',
        },
      ],
    },
  },
  {
    // Everything runs on Node but the web app's sources, which bring their own block.
    files: ['**/*.{ts,mjs,js}'],
    ignores: ['apps/web/src/**'],
    languageOptions: { globals: { ...globals.node, ...globals.es2024 } },
  },
  {
    // The web app runs in the browser, and its components follow the rules of React's hooks.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat['recommended-latest'],
    languageOptions: { globals: { ...globals.browser, ...globals.es2024 } },
  },
  {
    // Vitest fixtures must destructure their first argument, even when they need nothing from it.
    files: ['**/__tests__/**/*.ts', '**/testing/**/*.ts'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
);
