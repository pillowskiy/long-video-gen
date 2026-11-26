import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import type { Dispatch } from '#engine.ts';
import type { AnimateRequest, PaidStep } from '#film/steps.ts';

import { FalEngine } from '../fal-engine.ts';
import { h3MaxTurboImageToVideo } from '../models/h3-max-turbo-image-to-video.ts';
import type { Upload } from '../storage.ts';

type Call = { method: string; url: string; headers: Headers; body: string | undefined };

/** fal on a stubbed fetch: it answers each call as told and remembers every call it received. */
function stubFal(answer: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : undefined,
    };
    calls.push(call);
    return answer(call);
  };
  const posts = () => calls.filter((call) => call.method === 'POST' && call.url.startsWith(QUEUE));
  return { fetch, calls, posts };
}

const QUEUE = 'https://queue.fal.run';
const ENDPOINT = `${QUEUE}/minimax/h3-max-turbo/image-to-video`;
const REQUEST = `${QUEUE}/minimax/h3-max-turbo/requests/req-1`;

const cdn: Upload = { upload: async ({ name }) => `https://cdn.test/${name}` };

function keyframes() {
  const directory = mkdtempSync(join(tmpdir(), 'fal-engine-'));
  const first = join(directory, 'k0.png');
  const last = join(directory, 'k1.png');
  writeFileSync(first, 'the fox on the bank');
  writeFileSync(last, 'the fox on the ice');
  return { directory, first, last };
}

function segment(): Dispatch {
  const { first, last } = keyframes();
  const request: AnimateRequest = {
    action: 'The fox steps onto the ice and crosses toward the far bank.',
    camera: 'a slow push in',
    look: { style: 'watercolour', mood: 'hushed dawn', camera: 'steady, eye level' },
    seconds: 1,
    first: 'k0',
    last: 'k1',
    references: [],
    picture: { aspect: '16:9', height: 480 },
  };
  const step: PaidStep = {
    kind: 'segment',
    key: 'seg-s1',
    of: 's1',
    model: h3MaxTurboImageToVideo.name,
    request,
    inputs: ['k0', 'k1'],
  };
  return { step, model: h3MaxTurboImageToVideo, seed: 42, files: { k0: first, k1: last } };
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

const started = z.object({ file_name: z.string() });

describe('sending a step to fal', () => {
  test('a step is POSTed once to its endpoint, with the key and fallback off, and accepted by its id', async () => {
    const fal = stubFal(() => json({ request_id: 'req-1', status: 'IN_QUEUE' }));
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

    const sent = await engine.send(segment());

    expect(sent).toEqual({ outcome: 'accepted', requestId: 'req-1' });
    const [post] = fal.posts();
    expect(fal.posts()).toHaveLength(1);
    expect(post?.url).toBe(ENDPOINT);
    expect(post?.headers.get('authorization')).toBe('Key secret');
    expect(post?.headers.get('x-app-fal-disable-fallback')).toBe('true');
    expect(JSON.parse(post?.body ?? '{}')).toMatchObject({
      image_url: 'https://cdn.test/k0.png',
      end_image_url: 'https://cdn.test/k1.png',
      seed: 42,
    });
  });

  test('a 503 is an unknown outcome, and the POST is not sent again', async () => {
    const fal = stubFal(() => json({ detail: 'Service unavailable' }, 503));
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

    const sent = await engine.send(segment());

    expect(sent).toEqual({ outcome: 'unknown', reason: 'fal answered 503: Service unavailable' });
    expect(fal.posts()).toHaveLength(1);
  });

  test('a POST that throws is an unknown outcome, and it is not sent again', async () => {
    const fal = stubFal(() => {
      throw new TypeError('fetch failed: the connection was reset');
    });
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

    const sent = await engine.send(segment());

    expect(sent.outcome).toBe('unknown');
    expect(fal.posts()).toHaveLength(1);
  });

  test.each([400, 401, 403, 404, 413, 422])(
    'a %i is a refusal, with fal’s reason',
    async (status) => {
      const fal = stubFal(() =>
        json(
          {
            detail: [
              {
                loc: ['body', 'prompt'],
                msg: 'flagged by a content checker',
                type: 'content_policy_violation',
              },
            ],
          },
          status,
        ),
      );
      const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

      const sent = await engine.send(segment());

      expect(sent).toEqual({
        outcome: 'refused',
        reason: `fal answered ${status}: flagged by a content checker`,
      });
    },
  );

  test.each([429, 500, 502, 504])('a %i leaves the outcome unknown', async (status) => {
    const fal = stubFal(() => new Response('upstream timed out', { status }));
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

    const sent = await engine.send(segment());

    expect(sent).toEqual({
      outcome: 'unknown',
      reason: `fal answered ${status}: upstream timed out`,
    });
  });

  test('an answer without a request id leaves the outcome unknown', async () => {
    const fal = stubFal(() => json({ status: 'IN_QUEUE' }));
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });

    const sent = await engine.send(segment());

    expect(sent.outcome).toBe('unknown');
  });
});

describe('checking a request', () => {
  const checking = (answers: Record<string, Response>) => {
    const fal = stubFal(
      (call) => answers[call.url] ?? new Response('not stubbed', { status: 599 }),
    );
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch, upload: cdn });
    const { step, model } = segment();
    return { fal, check: () => engine.check(step, model, 'req-1') };
  };

  test.each(['IN_QUEUE', 'IN_PROGRESS'])('a request %s is running', async (status) => {
    const { check } = checking({
      [`${REQUEST}/status`]: json({ status, request_id: 'req-1' }, 202),
    });

    const checked = await check();

    expect(checked).toEqual({ outcome: 'running' });
  });

  test('a completed request is read by its model, under the owner and the app only', async () => {
    const { fal, check } = checking({
      [`${REQUEST}/status`]: json({ status: 'COMPLETED', request_id: 'req-1' }),
      [REQUEST]: json({
        video: { url: 'https://v3b.fal.media/files/b/clip.mp4', content_type: 'video/mp4' },
      }),
    });

    const checked = await check();

    expect(checked).toEqual({
      outcome: 'done',
      produced: {
        kind: 'file',
        source: { url: 'https://v3b.fal.media/files/b/clip.mp4' },
        mime: 'video/mp4',
      },
    });
    expect(fal.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      `GET ${REQUEST}/status`,
      `GET ${REQUEST}`,
    ]);
    expect(fal.calls.every((call) => call.headers.get('authorization') === 'Key secret')).toBe(
      true,
    );
  });

  test('a request that failed while running is transient on a 5xx and refused on a 422', async () => {
    const completed = () => json({ status: 'COMPLETED', request_id: 'req-1', error: 'failed' });
    const transient = checking({
      [`${REQUEST}/status`]: completed(),
      [REQUEST]: json({ detail: 'Runner disconnected', error_type: 'runner_disconnected' }, 503),
    });
    const refused = checking({
      [`${REQUEST}/status`]: completed(),
      [REQUEST]: json(
        {
          detail: [
            { msg: 'The content could not be processed.', type: 'content_policy_violation' },
          ],
        },
        422,
      ),
    });

    const retried = await transient.check();
    const held = await refused.check();

    expect(retried).toEqual({
      outcome: 'failed',
      kind: 'transient',
      reason: 'fal answered 503: Runner disconnected',
    });
    expect(held).toEqual({
      outcome: 'failed',
      kind: 'refused',
      reason: 'fal answered 422: The content could not be processed.',
    });
  });

  test('a status that cannot be read throws, so the caller reads it again', async () => {
    const { check } = checking({ [`${REQUEST}/status`]: json({ detail: 'Internal error' }, 500) });

    await expect(check()).rejects.toThrow('fal answered 500: Internal error');
  });
});

describe('input files', () => {
  test('a file is uploaded to fal storage once per engine, by its content', async () => {
    const fal = stubFal((call) => {
      if (call.url.startsWith('https://rest.fal.ai/storage/upload/initiate')) {
        const { file_name: name } = started.parse(JSON.parse(call.body ?? '{}'));
        return json({
          upload_url: `https://upload.test/${name}`,
          file_url: `https://v3b.fal.media/files/b/${name}`,
        });
      }
      if (call.method === 'PUT') return new Response(null, { status: 200 });
      return json({ request_id: 'req-1' });
    });
    const engine = new FalEngine({ credentials: 'secret', fetch: fal.fetch });
    const first = segment();
    const again = segment();

    await engine.send(first);
    await engine.send(again);

    const starts = fal.calls.filter((call) => call.url.includes('/storage/upload/initiate'));
    const puts = fal.calls.filter((call) => call.method === 'PUT');
    expect(starts).toHaveLength(2);
    expect(puts.map((call) => call.headers.get('content-type'))).toEqual([
      'image/png',
      'image/png',
    ]);
    expect(starts.every((call) => call.headers.get('authorization') === 'Key secret')).toBe(true);
    expect(fal.posts()).toHaveLength(2);
    expect(JSON.parse(fal.posts()[1]?.body ?? '{}')).toMatchObject({
      image_url: 'https://v3b.fal.media/files/b/k0.png',
      end_image_url: 'https://v3b.fal.media/files/b/k1.png',
    });
  });
});
