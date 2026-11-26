import { createHash } from 'node:crypto';

import type { StepKey } from './steps.ts';

// Object keys sorted at every level, so the same content always hashes the same, whatever built it.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== 'object') return value;

  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.fromEntries(entries.map(([name, inner]) => [name, canonical(inner)]));
}

/** A step's key: the hash of what it is made from, so a step with an output never runs again. */
export const toStepKey = (content: unknown): StepKey =>
  createHash('sha256')
    .update(JSON.stringify(canonical(content)))
    .digest('hex');

/** The seed a step's request carries: derived from its key, so the same key sends the same request. */
export const toSeed = (key: StepKey): number => Number.parseInt(key.slice(0, 8), 16);
