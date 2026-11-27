import { z } from 'zod';

import { draftSchema } from '#film/description.ts';
import type { WriteRequest } from '#film/steps.ts';
import type { Price } from '#models/models.ts';
import { fromUsd } from '#money.ts';

import type { Answer, FalInput, FalWriterModel } from '../fal-model.ts';

export type WriterOptions = {
  /** The LLM fal's router calls, by its OpenRouter name. */
  llm: string;
  /** Its price in dollars per million tokens. */
  rates: { input: number; output: number };
};

export const writerDefaults: WriterOptions = {
  // It kept the cast and wrote livelier lines than deepseek-v4.1-flash on the same ideas, for about
  // 5 cents a draft; OpenRouter's rates of 2026-11-27.
  llm: 'anthropic/claude-sonnet-5',
  rates: { input: 2, output: 10 },
};

const RULES = `You are the writer of a film made of short generated video clips that are joined into one continuous take. From the person's idea you draft the film's description: its bible and its storyboard.

The bible holds what must not change:
- look: the style, the mood and the camera language of the whole film;
- references: every character, every place and every object the story turns on, each with an id, a name and a description precise enough to draw it the same way every time. Every place is a reference of its own, so the background is drawn the same way throughout. Each is drawn alone from its description, so a description tells only of its own subject and never names another reference: a rider without the horse, a horse without its rider.

The storyboard is the opening keyframe, then the segments in order: K0 S1 S2 ... SN. The first segment opens on the opening keyframe, and every later segment opens on the last frame of the segment before it.

Rules:
- The film is one continuous take: no cuts, no transitions, no jump in time or place.
- Once a character enters the film, they stay in frame until its end and every later segment lists them in shows; the camera never leaves the cast to show a place or an object alone.
- The opening keyframe is a full frame at a clean pose: the place, the light, the pose and the framing.
- Each segment is one action, phrased as a continuation of the segment before it.
- Each segment's camera is its camera move, and its sound is what is heard besides speech: the place, the action, the weather.
- A continued clip cuts wherever its framing jumps, so the camera may move freely (follow, crane, orbit, push in), but each segment opens on the framing the segment before ended on and changes it gradually.
- Each segment's action fits one unbroken shot, and nothing happens before the segment that shows it.
- What is said goes in lines, each with the id of the reference who says it and the words alone; never put speech, quotes or dialogue in the action.
- The opening keyframe and each segment list in shows the ids of the references visible in them, at least one; a place counts.
- Each segment lasts within the limits given, near the length to aim for, and together they last at least the length given and less than one segment more.
- Ids are lowercase letters, digits and hyphens, and each id is used once across references, the opening keyframe and segments.

Answer with the bible and the storyboard as one JSON object that matches this JSON Schema.`;

// The draft's shape, given as the response format and, for a provider that only reads the prompt, in it too.
const SHAPE = z.toJSONSchema(draftSchema);

// The rules beyond the shape, such as ids that must be known, are not in JSON Schema, so RULES states them.
const systemFor = () => `${RULES}\n${JSON.stringify(SHAPE)}`;

const leastOf = ({ least, idea }: WriteRequest) => Math.max(least, idea.seconds);

function ideaFor(request: WriteRequest): string {
  const { idea, limits, segment } = request;
  return [
    `The idea: ${JSON.stringify(idea)}`,
    `The segments together last at least ${leastOf(request)} seconds and less than ${leastOf(request) + segment}.`,
    `Each segment lasts from ${limits.min} to ${limits.max} seconds; aim for about ${segment}.`,
  ].join('\n');
}

// A stated estimate until real drafts are measured: about four characters a token in; out, about
// 40 tokens a second of film, and 4,000 for the reasoning the default LLM does unless told not to.
const CHARS_PER_TOKEN = 4;
const ANSWER = { base: 500, perSecond: 40 };
const REASONING = 4_000;

// An OpenAI chat completion, as fal's router passes it back.
const completion = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string().nullish(), refusal: z.string().nullish() }),
        finish_reason: z.string().nullish(),
      }),
    )
    .min(1),
});

/**
 * The writer through fal's OpenRouter router, on its OpenAI chat route: one call drafts the bible
 * and the storyboard as JSON, held to the draft's JSON Schema by the response format.
 */
export function writer(options: Partial<WriterOptions> = {}): FalWriterModel {
  const { llm, rates } = { ...writerDefaults, ...options };

  return {
    name: `writer-${llm}`,
    version: 9,
    operation: 'write',
    endpoint: 'openrouter/router/openai/v1/chat/completions',
    app: 'openrouter/router',

    // UNVERIFIED: whether fal adds a margin to OpenRouter's rates.
    price: (request): Price => {
      const prompt = systemFor().length + ideaFor(request).length;
      const input = Math.ceil(prompt / CHARS_PER_TOKEN);
      const output = ANSWER.base + ANSWER.perSecond * leastOf(request) + REASONING;
      return { writer: fromUsd((input * rates.input + output * rates.output) / 1_000_000) };
    },

    // No seed: the draft is kept as an event, so it is reproduced from history.
    // Not strict: strict mode rejects keywords the shape uses, such as minLength; the edge checks it.
    toInput: (request): FalInput => ({
      model: llm,
      messages: [
        { role: 'system', content: systemFor() },
        { role: 'user', content: ideaFor(request) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'draft', strict: false, schema: SHAPE },
      },
    }),

    read: (answer): Answer => {
      const [choice] = completion.parse(answer).choices;
      const { content, refusal } = choice?.message ?? {};
      if (refusal) {
        return { outcome: 'failed', kind: 'refused', reason: `the writer refused: ${refusal}` };
      }
      const cut = choice?.finish_reason === 'length';
      if (cut || !content) {
        return { outcome: 'failed', kind: 'refused', reason: "the writer's answer was cut off" };
      }
      return { outcome: 'done', produced: { kind: 'text', text: content } };
    },
  };
}

export const defaultWriter = writer();
