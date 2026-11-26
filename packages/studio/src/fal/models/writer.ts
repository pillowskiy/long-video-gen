import { z } from 'zod';

import { describe } from '#film/description.ts';
import type { WriteRequest } from '#film/steps.ts';
import { fromUsd, type Micros } from '#money.ts';

import type { Answer, FalInput, FalWriterModel } from '../fal-model.ts';

export type WriterOptions = {
  /** The LLM fal's router calls, by its OpenRouter name. */
  llm: string;
  /** Its price in dollars per million tokens. */
  rates: { input: number; output: number };
};

export const writerDefaults: WriterOptions = {
  // The cheapest LLM in the investigation that lists structured outputs, at OpenRouter's rates of 2026-11-25.
  llm: 'deepseek/deepseek-v4.1-flash',
  rates: { input: 0.0507, output: 0.2028 },
};

const RULES = `You are the writer of a film made of short generated video clips that are joined into one continuous take. From the person's idea you draft the film's description: its bible and its storyboard.

The bible holds what must not change:
- look: the style, the mood and the camera language of the whole film;
- references: every character and every place the film shows, each with an id, a name and a description precise enough to draw it the same way every time. Every place is a reference of its own, so the background is drawn the same way throughout.

The storyboard is the opening keyframe, then the segments in order: K0 S1 S2 ... SN. The first segment opens on the opening keyframe, and every later segment opens on the last frame of the segment before it.

Rules:
- The film is one continuous take: no cuts, no transitions, no jump in time or place.
- The opening keyframe is a full frame at a clean pose: the place, the light, the pose and the framing.
- Each segment is one action, phrased as a continuation of the segment before it.
- Each segment's camera is its camera move, and its sound is what is heard besides speech: the place, the action, the weather.
- What is said goes in lines, each with the id of the reference who says it and the words alone; never put speech, quotes or dialogue in the action.
- The opening keyframe and each segment list in shows the ids of the references visible in them, at least one; a place counts.
- Each segment lasts within the limits given, near the length to aim for, and together they last at least the length given.
- Ids are lowercase letters, digits and hyphens, and each id is used once across references, the opening keyframe and segments.
- idea repeats the idea exactly as given, and takes is {}.

Answer with one JSON object that matches this JSON Schema and nothing else: no prose and no Markdown fence. Indent it with two spaces, one field to a line, so every bracket closes where it opened.`;

function systemFor({ least, limits }: WriteRequest): string {
  // The schema's rules beyond the shape are not in JSON Schema, so RULES states them in words.
  const shape = z.toJSONSchema(describe({ least, segment: limits }));
  return `${RULES}\n${JSON.stringify(shape)}`;
}

const leastOf = ({ least, idea }: WriteRequest) => Math.max(least, idea.seconds);

function ideaFor(request: WriteRequest): string {
  const { idea, limits, segment } = request;
  return [
    `The idea: ${JSON.stringify(idea)}`,
    `The segments together last at least ${leastOf(request)} seconds.`,
    `Each segment lasts from ${limits.min} to ${limits.max} seconds; aim for about ${segment}.`,
  ].join('\n');
}

// A stated estimate until real drafts are measured: about four characters a token in; out, about
// 40 tokens a second of film, and 4,000 for the reasoning the default LLM does unless told not to.
const CHARS_PER_TOKEN = 4;
const ANSWER = { base: 500, perSecond: 40 };
const REASONING = 4_000;

// Without a response format on the router, an LLM may still wrap its JSON in a Markdown fence.
const FENCED = /^```(?:json)?\s*\n([\s\S]*?)\n?```$/;

const unfenced = (text: string) => {
  const trimmed = text.trim();
  return FENCED.exec(trimmed)?.[1] ?? trimmed;
};

const result = z.object({
  output: z.string(),
  error: z.string().nullish(),
  partial: z.boolean().optional(),
});

/** The writer through fal's OpenRouter router: one call drafts the bible and the storyboard as JSON. */
export function writer(options: Partial<WriterOptions> = {}): FalWriterModel {
  const { llm, rates } = { ...writerDefaults, ...options };

  return {
    name: `writer-${llm}`,
    version: 3,
    operation: 'write',
    endpoint: 'openrouter/router',

    // UNVERIFIED: whether fal adds a margin to OpenRouter's rates.
    price: (request): Micros => {
      const prompt = systemFor(request).length + ideaFor(request).length;
      const input = Math.ceil(prompt / CHARS_PER_TOKEN);
      const output = ANSWER.base + ANSWER.perSecond * leastOf(request) + REASONING;
      return fromUsd((input * rates.input + output * rates.output) / 1_000_000);
    },

    // The router takes no seed; its output is kept as an event, so a draft is reproduced from history.
    toInput: (request): FalInput => ({
      model: llm,
      system_prompt: systemFor(request),
      prompt: ideaFor(request),
    }),

    // UNVERIFIED: when the router sets error or partial on a 200; either is held for the person.
    read: (answer): Answer => {
      const { output, error, partial } = result.parse(answer);
      if (error) {
        return { outcome: 'failed', kind: 'refused', reason: `the router reported: ${error}` };
      }
      if (partial) {
        return { outcome: 'failed', kind: 'refused', reason: "the writer's answer was cut off" };
      }
      return { outcome: 'done', produced: { kind: 'text', text: unfenced(output) } };
    },
  };
}

export const defaultWriter = writer();
