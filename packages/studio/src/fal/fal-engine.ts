import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';

import { z } from 'zod';

import type { Checked, Dispatch, Engine, Sent } from '#engine.ts';
import type { PaidStep, StepKey } from '#film/steps.ts';
import type { Model } from '#models/models.ts';

import type { FalInput, FalModel, FileUrls } from './fal-model.ts';
import { flux2Flash } from './models/flux-2-flash.ts';
import { flux2FlashEdit } from './models/flux-2-flash-edit.ts';
import { h3ImageToVideo } from './models/h3-image-to-video.ts';
import { h3MaxReferenceToVideo } from './models/h3-max-reference-to-video.ts';
import { h3MaxTurboImageToVideo } from './models/h3-max-turbo-image-to-video.ts';
import { defaultWriter } from './models/writer.ts';
import { FalStorage, type Upload } from './storage.ts';

export type FalEngineOptions = {
  /** The fal key, sent as `Authorization: Key ...`. */
  credentials: string;
  /** The models this engine offers, found by name; a writer on another LLM is added here. */
  models?: FalModel[];
  fetch?: typeof fetch;
  /** fal's queue, where requests are POSTed and read back. */
  queue?: string;
  /** How a local input file reaches fal; by default fal's CDN storage. */
  upload?: Upload;
};

export const falDefaults = {
  models: [
    defaultWriter,
    flux2Flash,
    flux2FlashEdit,
    h3ImageToVideo,
    h3MaxReferenceToVideo,
    h3MaxTurboImageToVideo,
  ],
  queue: 'https://queue.fal.run',
};

// The POST outcomes that say for certain the request was not accepted.
const REFUSING = new Set([400, 401, 403, 404, 413, 422]);

const MIMES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
};

type Reply = { status: number; ok: boolean; body: unknown };

const submitted = z.object({ request_id: z.string().min(1) });
const queued = z.object({ status: z.enum(['IN_QUEUE', 'IN_PROGRESS', 'COMPLETED']) });
const explained = z.object({
  detail: z.union([z.string(), z.array(z.object({ msg: z.string() }))]).optional(),
  error: z.string().optional(),
});

function parsed(text: string): unknown {
  try {
    const body: unknown = JSON.parse(text);
    return body;
  } catch {
    return text;
  }
}

/** Why fal answered as it did, in its own words: a detail, a list of model errors, or the raw text. */
function reasonFor({ status, body }: Reply): string {
  const read = explained.safeParse(body);
  const detail = read.success ? (read.data.detail ?? read.data.error) : undefined;
  const words = Array.isArray(detail)
    ? detail.map((each) => each.msg).join('; ')
    : (detail ?? (typeof body === 'string' ? body.trim().slice(0, 500) : ''));

  return words ? `fal answered ${status}: ${words}` : `fal answered ${status}`;
}

function sentFrom(reply: Reply): Sent {
  if (reply.ok) {
    const accepted = submitted.safeParse(reply.body);
    if (accepted.success) return { outcome: 'accepted', requestId: accepted.data.request_id };

    return { outcome: 'unknown', reason: `fal answered ${reply.status} without a request id` };
  }

  const reason = reasonFor(reply);
  const refused = REFUSING.has(reply.status);
  return refused ? { outcome: 'refused', reason } : { outcome: 'unknown', reason };
}

function inputFor(step: PaidStep, card: FalModel, files: FileUrls, seed: number): FalInput {
  const drawn = step.kind === 'reference' || step.kind === 'keyframe';

  if (step.kind === 'writer' && card.operation === 'write') {
    return card.toInput(step.request, files, seed);
  }
  if (drawn && card.operation === 'draw') {
    return card.toInput(step.request, files, seed);
  }
  if (step.kind === 'segment' && card.operation === 'animate') {
    return card.toInput(step.request, files, seed);
  }
  throw new Error(`${card.name} cannot make a ${step.kind}`);
}

// fal serves status and result under the owner and the app only; the endpoint's own path there is a 405.
const appOf = (endpoint: string) => endpoint.split('/').slice(0, 2).join('/');

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * The engine on fal's queue over plain HTTP. A request is POSTed once and never again, since fal
 * has no idempotency key; its outcome is classified, and only a certain one is reported as such.
 */
export class FalEngine implements Engine {
  readonly #credentials: string;
  readonly #models: Map<string, FalModel>;
  readonly #fetch: typeof fetch;
  readonly #queue: string;
  readonly #upload: Upload;
  // The same keyframe opens one segment and closes another, so a file is uploaded once per engine.
  readonly #uploaded = new Map<string, Promise<string>>();

  constructor({
    credentials,
    models = falDefaults.models,
    fetch = globalThis.fetch,
    queue = falDefaults.queue,
    upload = new FalStorage({ credentials, fetch }),
  }: FalEngineOptions) {
    this.#credentials = credentials;
    this.#models = new Map(models.map((model) => [model.name, model]));
    this.#fetch = fetch;
    this.#queue = queue;
    this.#upload = upload;
  }

  async send({ step, model, seed, files }: Dispatch): Promise<Sent> {
    const card = this.#cardFor(model);
    const urls = await this.#urlsFor(files);
    const input = inputFor(step, card, urls, seed);

    let reply: Reply;
    try {
      reply = await this.#call(`${this.#queue}/${card.endpoint}`, {
        method: 'POST',
        headers: {
          ...this.#headers(),
          'Content-Type': 'application/json',
          // Without it the app may reroute the request to another model.
          'x-app-fal-disable-fallback': 'true',
        },
        body: JSON.stringify(input),
      });
    } catch (error) {
      return {
        outcome: 'unknown',
        reason: `the POST to ${card.endpoint} got no answer: ${messageOf(error)}`,
      };
    }
    return sentFrom(reply);
  }

  async check(_step: PaidStep, model: Model, requestId: string): Promise<Checked> {
    const card = this.#cardFor(model);
    const request = `${this.#queue}/${appOf(card.endpoint)}/requests/${encodeURIComponent(requestId)}`;

    const status = await this.#call(`${request}/status`, { headers: this.#headers() });
    if (!status.ok) throw new Error(`reading the status of ${requestId}: ${reasonFor(status)}`);

    const { status: state } = queued.parse(status.body);
    if (state !== 'COMPLETED') return { outcome: 'running' };

    const result = await this.#call(request, { headers: this.#headers() });
    if (result.ok) return card.read(result.body);
    if (result.status === 422)
      return { outcome: 'failed', kind: 'refused', reason: reasonFor(result) };
    if (result.status >= 500)
      return { outcome: 'failed', kind: 'transient', reason: reasonFor(result) };

    throw new Error(`reading the result of ${requestId}: ${reasonFor(result)}`);
  }

  #cardFor(model: Model): FalModel {
    const card = this.#models.get(model.name);
    if (!card) throw new Error(`the fal engine offers no model named ${model.name}`);

    return card;
  }

  #headers(): Record<string, string> {
    return { Authorization: `Key ${this.#credentials}`, Accept: 'application/json' };
  }

  async #call(url: string, init: RequestInit): Promise<Reply> {
    const response = await this.#fetch(url, init);
    const text = await response.text();

    return { status: response.status, ok: response.ok, body: parsed(text) };
  }

  async #urlsFor(files: Record<StepKey, string>): Promise<FileUrls> {
    const entries = await Promise.all(
      Object.entries(files).map(async ([key, path]) => {
        const url = await this.#urlFor(path);
        return [key, url] as const;
      }),
    );
    return Object.fromEntries(entries);
  }

  async #urlFor(path: string): Promise<string> {
    const bytes = await readFile(path);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const known = this.#uploaded.get(hash);
    if (known) return known;

    const mime = MIMES[extname(path).toLowerCase()] ?? 'application/octet-stream';
    const uploading = this.#upload.upload({ bytes, mime, name: basename(path) });
    this.#uploaded.set(hash, uploading);
    // A failed upload is forgotten, so the next send tries it again.
    uploading.catch(() => this.#uploaded.delete(hash));

    return uploading;
  }
}
