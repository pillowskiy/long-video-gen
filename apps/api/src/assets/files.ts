import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';

import type { Asset } from '@long-video/studio';

import { NotFound } from '../errors.ts';

/** Where the API reads a kept file from, knowing only its hash, as a browser does. */
export interface AssetFiles {
  find(hash: string): Promise<Asset | undefined>;
  path(asset: Asset): Promise<string>;
}

/** A part of a file, both ends included, as HTTP counts bytes. */
type Span = { start: number; end: number };

/**
 * The one span a Range header asks for. A header this does not read, or several ranges, get the
 * whole file, which HTTP allows; a span past the end cannot be served.
 */
function spanOf(header: string | undefined, size: number): Span | 'unsatisfiable' | undefined {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return undefined;

  const [, first = '', last = ''] = match;
  if (first === '' && last === '') return undefined;

  if (first === '') {
    const suffix = Number(last);
    if (suffix === 0 || size === 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }

  const start = Number(first);
  const end = last === '' ? size - 1 : Math.min(Number(last), size - 1);
  const fits = start < size && start <= end;
  return fits ? { start, end } : 'unsatisfiable';
}

/** A kept file by its hash, whole or the span asked for, so a video can seek. */
export async function serveAsset(
  files: AssetFiles,
  hash: string,
  range: string | undefined,
): Promise<Response> {
  const asset = await files.find(hash);
  if (!asset) throw new NotFound(`asset ${hash}`);

  const path = await files.path(asset);
  const size = asset.bytes;
  const headers = {
    'Content-Type': asset.mime,
    'Accept-Ranges': 'bytes',
    // A file is named by its content, so what is served under a hash never changes.
    'Cache-Control': 'public, max-age=31536000, immutable',
  };

  const span = spanOf(range, size);
  if (span === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'Content-Range': `bytes */${size}` },
    });
  }

  if (!span) {
    const whole = Readable.toWeb(createReadStream(path));
    return new Response(whole, { headers: { ...headers, 'Content-Length': String(size) } });
  }

  const { start, end } = span;
  const part = Readable.toWeb(createReadStream(path, { start, end }));
  return new Response(part, {
    status: 206,
    headers: {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
    },
  });
}
