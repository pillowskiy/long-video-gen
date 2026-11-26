import type { Asset } from '#film/events.ts';

import type { Source } from './engine.ts';

/** Where files live, by the hash of their content; storing the same content twice is harmless. */
export interface Assets {
  put(source: Source, mime: string): Promise<Asset>;
  /** A local path the codec can read. */
  path(asset: Asset): Promise<string>;
}
