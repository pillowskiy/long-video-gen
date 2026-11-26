import { z } from 'zod';

/** A local input file as it goes to fal. */
export type LocalFile = { bytes: Uint8Array; mime: string; name: string };

/** How a local file reaches fal: as a URL an endpoint can read. */
export interface Upload {
  upload(file: LocalFile): Promise<string>;
}

export type FalStorageOptions = {
  credentials: string;
  fetch?: typeof fetch;
  /** fal's REST API, where an upload is started. */
  rest?: string;
};

export const falStorageDefaults = { rest: 'https://rest.fal.ai' };

const started = z.object({ upload_url: z.string().min(1), file_url: z.string().min(1) });

/**
 * fal's CDN storage over REST, as `@fal-ai/client` 1.11 uploads: start the upload, then PUT the
 * bytes to the URL it returns. fal recommends it over data URIs, which only some endpoints take.
 */
export class FalStorage implements Upload {
  readonly #credentials: string;
  readonly #fetch: typeof fetch;
  readonly #rest: string;

  constructor({
    credentials,
    fetch = globalThis.fetch,
    rest = falStorageDefaults.rest,
  }: FalStorageOptions) {
    this.#credentials = credentials;
    this.#fetch = fetch;
    this.#rest = rest;
  }

  async upload({ bytes, mime, name }: LocalFile): Promise<string> {
    const start = await this.#fetch(
      `${this.#rest}/storage/upload/initiate?storage_type=fal-cdn-v3`,
      {
        method: 'POST',
        headers: {
          Authorization: `Key ${this.#credentials}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content_type: mime, file_name: name }),
      },
    );
    if (!start.ok)
      throw new Error(`fal storage answered ${start.status} to starting an upload of ${name}`);

    const body: unknown = await start.json();
    const { upload_url: target, file_url: url } = started.parse(body);

    const put = await this.#fetch(target, {
      method: 'PUT',
      headers: { 'Content-Type': mime },
      body: bytes,
    });
    if (!put.ok) throw new Error(`fal storage answered ${put.status} to the upload of ${name}`);

    return url;
  }
}
