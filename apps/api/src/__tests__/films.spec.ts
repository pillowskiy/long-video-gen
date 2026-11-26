import { setTimeout as sleep } from 'node:timers/promises';

import { describe, expect, test } from 'vitest';

import { described, finished, IDEA, partOf, world } from './api.dsl.ts';

describe('a film through the API', { timeout: 60_000 }, () => {
  test('an idea becomes a film you can read', async () => {
    const { person, logs } = world();

    const id = await person.starts();
    await person.sees(id, described);

    const response = await person.reads(id);
    const film = await response.json();
    expect(film.description?.idea).toEqual(IDEA);
    expect(film.view.parts.map((part) => part.status)).toContain('ready');

    const listed = await person.lists();
    expect(await listed.json()).toEqual([
      {
        id,
        title: IDEA.text,
        stage: 'described',
        run: { kind: 'idle' },
        spent: film.view.spent,
        version: film.view.version,
        updated: expect.any(String),
      },
    ]);

    const stored = logs.filter((line) => line.film === id).map((line) => line.type);
    expect(stored).toEqual([
      'film-started',
      'step-sending',
      'step-submitted',
      'step-made',
      'drafted',
    ]);
  });

  test('the stream sends the film as it changes, and the film plays from any point', async () => {
    const { person } = world();
    const id = await person.starts();
    const watching = await person.watches(id);
    await watching.until(described);

    await person.renders(id);
    const made = await watching.until(finished);
    await watching.close();

    const versions = watching.seen.map((body) => body.view.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);

    const output = partOf(made, 'film')?.output;
    if (output?.kind !== 'film') throw new Error('the film has no output');
    const part = await person.plays(output.asset.hash, 'bytes=0-99');
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(`bytes 0-99/${output.asset.bytes}`);
    const bytes = await part.arrayBuffer();
    expect(bytes.byteLength).toBe(100);
  });

  test('a revision priced before another one is refused with its price now', async () => {
    const { person } = world();
    const id = await person.starts();
    const film = await person.sees(id, described);
    if (!film.description) throw new Error('the film is described');
    const { revision } = film.view;
    const first = { ...film.description, takes: { s1: 1 } };
    const second = { ...film.description, takes: { s1: 2 } };

    const applied = await person.revises(id, first, revision);
    expect(applied.status).toBe(200);

    const stale = await person.revises(id, second, revision);
    expect(stale.status).toBe(409);
    const response = await person.quotes(id, second);
    const { quote } = await response.json();
    expect(await stale.json()).toEqual({
      error: expect.objectContaining({ kind: 'stale' }),
      quote,
    });

    const again = await person.revises(id, second, revision + 1);
    expect(again.status).toBe(200);
  });

  test('a step whose outcome is unknown is resolved, and the film is finished', async () => {
    const { person, fal } = world({
      script: (step, attempt) =>
        step.kind === 'segment' && step.of === 's1' && attempt === 1 ? { send: 'unknown' } : {},
    });
    const id = await person.starts();
    await person.sees(id, described);
    await person.renders(id);
    const held = await person.sees(id, (body) => body.view.run.kind === 'idle');
    const s1 = partOf(held, 's1');
    if (s1?.status !== 'unknown') throw new Error('s1 is held as unknown');

    const response = await person.resolves(id, s1.key, false);

    const resolved = await response.json();
    expect(partOf(resolved, 's1')?.status).toBe('ready');
    expect(resolved.view.reserved).toBe(0);

    await person.renders(id);
    await person.sees(id, finished);
    expect(fal.received.filter((each) => each.key === s1.key).map((each) => each.attempt)).toEqual([
      1, 2,
    ]);
  });

  test('a render resumes after the API is rebuilt on the same files', async () => {
    const api = world();
    const { person, fal, logs } = api;
    const id = await person.starts();
    await person.sees(id, described);

    await person.renders(id);
    await person.sees(id, (body) => body.view.parts.some((part) => part.status === 'submitted'));
    await api.restarts();
    const restartedAt = logs.length;

    await person.sees(id, finished);
    const madeAfter = logs.slice(restartedAt).filter((line) => line.type === 'step-made');
    expect(madeAfter.length).toBeGreaterThan(0);
    const sends = fal.received.map((each) => each.key);
    expect(new Set(sends).size).toBe(sends.length);
  });

  test('a film list lost from the database is rebuilt from the histories on start', async () => {
    const api = world();
    const { person } = api;
    const id = await person.starts();
    const film = await person.sees(id, described);
    api.forgetsTheFilmList();

    await api.restarts();

    const listed = await person.lists();
    expect(await listed.json()).toEqual([
      expect.objectContaining({ id, title: IDEA.text, version: film.view.version }),
    ]);
  });

  test(
    'a database locked for a while delays a render and loses no request',
    { timeout: 20_000 },
    async () => {
      const api = world({ slow: 50 });
      const { person, fal } = api;
      const id = await person.starts();
      await person.sees(id, described);

      await person.renders(id);
      await person.sees(id, (body) => body.view.parts.some((part) => part.status === 'sending'));
      const released = api.locksTheDatabase(500);

      const film = await person.sees(id, finished);
      await released;
      expect(film.view.parts.map((part) => part.status)).not.toContain('unknown');
      const sends = fal.received.map((each) => each.key);
      expect(new Set(sends).size).toBe(sends.length);
    },
  );

  test('a shutdown leaves nothing running, not even a render asked for as it began', async () => {
    const api = world({ slow: 100 });
    const { person, fal, logs } = api;
    const first = await person.starts();
    const second = await person.starts({ ...IDEA, text: 'a heron lifts off a misty pond' });
    await person.sees(first, described);
    await person.sees(second, described);
    await person.renders(first);

    const closing = api.closes();
    const late = person.renders(second);
    await closing;
    await late;
    const sent = fal.received.length;
    const failed = logs.filter((line) => line.message === 'the flow stopped').length;

    await sleep(500);
    expect(fal.received).toHaveLength(sent);
    expect(logs.filter((line) => line.message === 'the flow stopped')).toHaveLength(failed);
  });
});
