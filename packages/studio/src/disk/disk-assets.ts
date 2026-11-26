import { createHash } from 'node:crypto';
import { access, copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Source } from '#engine.ts';
import type { Asset } from '#film/events.ts';

const EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'audio/wav': '.wav',
  'application/json': '.json',
};

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

async function read(source: Source): Promise<Uint8Array> {
  if ('bytes' in source) return source.bytes;
  if ('path' in source) return readFile(source.path);

  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`fetching ${source.url} answered ${response.status}`);

  const body = await response.arrayBuffer();
  return new Uint8Array(body);
}

/** Assets in a local directory, one file per content hash. */
export class DiskAssets implements Assets {
  readonly directory: string;

  constructor(directory: string) {
    this.directory = directory;
  }

  async put(source: Source, mime: string): Promise<Asset> {
    const bytes = await read(source);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const asset: Asset = { hash, mime, bytes: bytes.byteLength };
    const target = this.#pathFor(asset);

    const stored = await exists(target);
    if (!stored) {
      await mkdir(this.directory, { recursive: true });
      if ('path' in source) await copyFile(source.path, target);
      else await writeFile(target, bytes);
    }
    return asset;
  }

  async path(asset: Asset): Promise<string> {
    return this.#pathFor(asset);
  }

  /** The asset kept under a hash, for those who know only the hash, such as a browser. */
  async find(hash: string): Promise<Asset | undefined> {
    for (const mime of Object.keys(EXTENSIONS)) {
      const path = this.#pathFor({ hash, mime, bytes: 0 });
      const found = await stat(path).catch(() => undefined);
      if (found) return { hash, mime, bytes: found.size };
    }
    return undefined;
  }

  #pathFor(asset: Asset) {
    return join(this.directory, `${asset.hash}${EXTENSIONS[asset.mime] ?? ''}`);
  }
}
