import type { Measures } from '#shared/api/contract.ts';
import { assetUrl } from '#shared/api/transport.ts';

export const measureKeys = { one: (hash: string) => ['measures', hash] as const };

/** The film's measures per frame, a file the API keeps by its content's hash like any asset. */
export async function getMeasures(hash: string): Promise<Measures> {
  const response = await fetch(assetUrl(hash));
  if (!response.ok) throw new Error(`The measures could not be loaded (${response.status}).`);

  return response.json();
}
