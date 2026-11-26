import { describe, expect, test } from 'vitest';

import type { Dispatch } from '#engine.ts';
import { Film } from '#film/film.ts';
import { fromUsd } from '#money.ts';
import { render } from '#render/render.ts';

import { scene } from './studio.dsl.ts';

const BUDGET = fromUsd(10);
const WRITER = fromUsd(0.001);

describe('a render', { timeout: 120_000 }, () => {
  test('never sends a request twice, wherever it stops', async () => {
    const whole = scene();
    await whole.person.drafts();
    const drafted = whole.history.length;
    await whole.person.renders(BUDGET);
    const length = whole.history.length - drafted;

    for (let stop = 1; stop < length; stop += 1) {
      const { person, film, fal, history, resumes, stages, options, profile } = scene();
      await person.drafts();

      // The consumer stores `stop` events of the render, then the process dies.
      for await (const event of render(film(), stages, { budget: BUDGET, options })) {
        history.push(event);
        if (history.length - drafted >= stop) break;
      }
      await resumes();

      const sends = fal.received.map((each) => `${each.key}:${each.attempt}`);
      expect(new Set(sends).size, `stopped after ${stop} events`).toBe(sends.length);

      for (let seen = drafted; seen <= history.length; seen += 1) {
        const { spent, reserved } = Film.replay(history.slice(0, seen), profile).view();
        expect(spent - WRITER + reserved).toBeLessThanOrEqual(BUDGET);
      }
    }
  });

  test('sends no request before its reservation is stored', async () => {
    const { person, film, fal, stages, options } = scene();
    await person.drafts();
    const storedAt = new Map<string, number>();
    const sentAt: Array<{ key: string; at: number }> = [];
    const send = fal.send.bind(fal);
    fal.send = async (dispatch: Dispatch) => {
      sentAt.push({ key: dispatch.step.key, at: performance.now() });
      return send(dispatch);
    };

    for await (const event of render(film(), stages, { budget: BUDGET, options })) {
      // A slow store: the render must not act on an event before this resolves.
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (event.type === 'step-sending') storedAt.set(event.data.step.key, performance.now());
    }

    expect(sentAt.length).toBeGreaterThan(0);
    for (const { key, at } of sentAt) {
      const stored = storedAt.get(key);
      expect(stored, `stored before sending ${key}`).toBeDefined();
      expect(stored ?? Infinity).toBeLessThan(at);
    }
  });
});
