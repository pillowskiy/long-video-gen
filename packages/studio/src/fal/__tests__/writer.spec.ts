import { describe as scenario, expect, test } from 'vitest';
import { z } from 'zod';

import { type Description, draftSchema } from '#film/description.ts';
import type { WriteRequest } from '#film/steps.ts';
import { totalOf } from '#models/models.ts';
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

const answer = (content: string, finish = 'stop') => ({
  id: 'gen-1',
  object: 'chat.completion',
  choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: finish }],
  usage: { prompt_tokens: 3000, completion_tokens: 2500, cost: 0.0007 },
});

scenario('the writer', () => {
  test('it asks the router’s chat route for a draft held to the draft’s JSON Schema', () => {
    const input = fal.toInput(request, {}, 1);

    const route = 'openrouter/router/openai/v1/chat/completions';
    const messages = z
      .array(z.object({ role: z.string(), content: z.string() }))
      .parse(input.messages);
    expect(problemsWith(input, 'openrouter-router-chat-completions', route)).toEqual([]);
    expect(input).toMatchObject({
      model: 'anthropic/claude-sonnet-5',
      response_format: {
        type: 'json_schema',
        json_schema: { schema: z.toJSONSchema(draftSchema) },
      },
    });
    expect(messages[0]?.content).toContain('one continuous take');
    expect(messages[1]?.content).toContain('at least 45 seconds and less than 55');
    expect(messages[1]?.content).toContain('from 0.92 to 15 seconds; aim for about 10');
  });

  test('a completion’s content reads as a draft', () => {
    const { bible, storyboard } = draft;

    const read = fal.read(answer(JSON.stringify({ bible, storyboard })));

    if (read.outcome !== 'done' || read.produced.kind !== 'text')
      throw new Error('the answer was not read as text');
    const raw: unknown = JSON.parse(read.produced.text);
    expect(draftSchema.parse(raw)).toEqual({ bible, storyboard });
  });

  test('an answer cut off at its length is a refusal', () => {
    expect(fal.read(answer('{"bible": {', 'length'))).toMatchObject({
      outcome: 'failed',
      kind: 'refused',
    });
  });

  test('a draft is priced at a few cents on the default LLM', () => {
    const price = totalOf(fal.price(request));

    expect(price).toBeGreaterThan(0);
    expect(price).toBeLessThan(fromUsd(0.1));
  });

  test('another LLM is another model, priced at its own rates', () => {
    const other = writer({ llm: 'openai/gpt-6-luna', rates: { input: 5, output: 25 } });

    expect(other.name).not.toBe(fal.name);
    expect(totalOf(other.price(request))).toBeGreaterThan(totalOf(fal.price(request)));
  });
});
