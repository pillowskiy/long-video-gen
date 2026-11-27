import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, test } from 'vitest';

// The radius scale lives in the theme; a class that names a radius off it falls back to none.
const src = join(import.meta.dirname, '../../..');
const theme = readFileSync(join(src, 'shared/ui/theme.css'), 'utf8');
const scale = new Set([...theme.matchAll(/--radius-([a-z]+):/g)].map(([, name]) => name));

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('every rounded corner is on the scale', () => {
  test('a radius class names a step of the theme, a pill, or none', () => {
    const named = sources(src).flatMap((path) =>
      [
        ...readFileSync(path, 'utf8').matchAll(
          /\brounded(?:-[trblse]{1,2})?-(\[[^\]]*\]|[a-z0-9]+)/g,
        ),
      ].map(([found, step = '']) => ({ path: path.slice(src.length + 1), found, step })),
    );
    const off = named.filter(({ step }) => !scale.has(step) && step !== 'full' && step !== 'none');

    expect(scale).toEqual(new Set(['tile', 'field', 'control', 'card', 'panel']));
    expect(named.length).toBeGreaterThan(20);
    expect(off.map(({ path, found }) => `${path}: ${found}`)).toEqual([]);
  });
});
