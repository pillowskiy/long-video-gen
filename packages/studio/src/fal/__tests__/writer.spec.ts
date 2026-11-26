import { describe as scenario, expect, test } from 'vitest';

import { describe, type Description } from '#film/description.ts';
import type { WriteRequest } from '#film/steps.ts';
import { fromUsd } from '#money.ts';

import { writer } from '../models/writer.ts';
import { problemsWith } from './openapi.ts';

const request: WriteRequest = {
  idea: { text: 'a fox crosses a frozen river at dawn', seconds: 45, aspect: '16:9' },
  segment: 10,
  limits: { min: 0.92, max: 15 },
  least: 45,
};

const draft: Description = {
  idea: request.idea,
  bible: {
    look: {
      style: 'hand-painted watercolour',
      mood: 'hushed, cold dawn',
      camera: 'slow and steady, at eye level',
    },
    references: [
      { id: 'mira', name: 'Mira', description: 'a slender red fox with a white-tipped tail' },
      { id: 'river', name: 'the river', description: 'a wide frozen river between pine banks' },
    ],
  },
  storyboard: {
    opening: {
      id: 'k0',
      description: 'Mira at the edge of the ice, one paw raised',
      shows: ['mira', 'river'],
    },
    segments: [
      {
        id: 's1',
        action: 'She steps onto the ice and starts across.',
        camera: 'a slow push in',
        sound: 'wind over the ice, the ice creaking under her',
        lines: [],
        shows: ['mira', 'river'],
        seconds: 12,
      },
      {
        id: 's2',
        action: 'She keeps low and crosses the middle, then stops and listens.',
        camera: 'a slow track left',
        sound: 'the wind dropping, a far crack in the ice',
        lines: [{ speaker: 'mira', text: 'Not yet.' }],
        shows: ['mira', 'river'],
        seconds: 11,
      },
      {
        id: 's3',
        action: 'She goes on and reaches the far bank.',
        camera: 'a gentle tilt up',
        sound: 'paws on snow, birds waking in the pines',
        lines: [],
        shows: ['mira', 'river'],
        seconds: 11,
      },
      {
        id: 's4',
        action: 'She trots off into the pines, leaving her tracks on the river.',
        camera: 'a slow pull back',
        sound: 'birds, the wind in the pines',
        lines: [],
        shows: ['mira', 'river'],
        seconds: 11,
      },
    ],
  },
  takes: {},
};

const fal = writer();

scenario('the writer', () => {
  test('it asks fal’s router for the description, with the rules and the schema in its system prompt', () => {
    const input = fal.toInput(request, {}, 1);

    expect(problemsWith(input, 'openrouter-router', 'openrouter/router')).toEqual([]);
    expect(input).toMatchObject({ model: 'deepseek/deepseek-v4.1-flash' });
    expect(input.system_prompt).toContain('one continuous take');
    expect(input.system_prompt).toContain('"opening"');
    expect(input.system_prompt).toContain('"lines"');
    expect(input.prompt).toContain('at least 45 seconds');
    expect(input.prompt).toContain('from 0.92 to 15 seconds; aim for about 10');
  });

  test.each([
    ['plain', JSON.stringify(draft)],
    ['in a Markdown fence', `\`\`\`json\n${JSON.stringify(draft, null, 2)}\n\`\`\``],
  ])('a valid answer, %s, reads as a description', (_how, output) => {
    const read = fal.read({ output, usage: { cost: 0.0004 } });
    if (read.outcome !== 'done' || read.produced.kind !== 'text')
      throw new Error('the answer was not read as text');

    const raw: unknown = JSON.parse(read.produced.text);
    const parsed = describe({ least: request.least, segment: request.limits }).safeParse(raw);

    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.data).toEqual(draft);
  });

  test('an error reported by the router is a refusal', () => {
    expect(fal.read({ output: '', error: 'provider returned an error' })).toMatchObject({
      outcome: 'failed',
      kind: 'refused',
    });
  });

  test('a draft is priced at a fraction of a cent on the default LLM', () => {
    const price = fal.price(request);

    expect(price).toBeGreaterThan(0);
    expect(price).toBeLessThan(fromUsd(0.01));
  });

  test('another LLM is another model, priced at its own rates', () => {
    const other = writer({ llm: 'openai/gpt-6-luna', rates: { input: 0.1, output: 0.5 } });

    expect(other.name).not.toBe(fal.name);
    expect(other.price(request)).toBeGreaterThan(fal.price(request));
  });
});
