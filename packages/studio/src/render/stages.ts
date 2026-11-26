import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import { Composer } from '#composer/composer.ts';
import type { Engine, Produced } from '#engine.ts';
import { describe, type Description } from '#film/description.ts';
import type { Asset, Output } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { FilmStep, PaidStep, StepKey } from '#film/steps.ts';
import { limitsFor, type Profile } from '#models/profile.ts';

/** What a generated step delivered, kept where files live, with the local files its inputs made. */
export type Delivery = {
  step: PaidStep;
  produced: Produced;
  asset: Asset;
  inputs: Record<StepKey, string>;
  profile: Profile;
};

/** What a delivered result turned out to be: what the step made, or why it is not what was asked. */
export type Reading = { made: Output; drafted?: Description } | { refused: string };

/** A step an engine generates: the engine that sends and follows it, and how its result is kept and read. */
export type Generated = {
  engine: Engine;
  /** Where its result is kept, and where the files its inputs made are read from. */
  assets: Assets;
  /** A throw means the result cannot be read at all, which breaks the step. */
  inspect(delivery: Delivery): Promise<Reading>;
};

/** A step made locally: the film joined from its made clips. */
export type Composed = { make(step: FilmStep, state: FilmState): Promise<Output> };

/** How each kind of step is made; the app that runs renders builds it from its engine, codec and assets. */
export type Stages = {
  writer: Generated;
  reference: Generated;
  keyframe: Generated;
  segment: Generated;
  film: Composed;
};

/** The writer: its answer is read at the edge, and an answer outside the schema is refused, still paid. */
export function writing(engine: Engine, assets: Assets): Generated {
  return {
    engine,
    assets,
    async inspect({ produced, asset, profile }) {
      if (produced.kind !== 'text') return { refused: 'the writer did not answer with text' };

      let raw: unknown;
      try {
        raw = JSON.parse(produced.text);
      } catch {
        return { refused: 'the writer did not answer with JSON' };
      }

      const read = describe(limitsFor(profile)).safeParse(raw);
      if (!read.success)
        return { refused: read.error.issues.map((each) => each.message).join('; ') };

      return { made: { kind: 'text', asset }, drafted: read.data };
    },
  };
}

/** References and keyframes: a drawn picture is kept as it is. */
export function drawing(engine: Engine, assets: Assets): Generated {
  return {
    engine,
    assets,
    inspect: async ({ asset }) => ({ made: { kind: 'image', asset } }),
  };
}

/** Segments: a clip is probed and measured against the keyframes it was asked to start and end on. */
export function animating(engine: Engine, assets: Assets, codec: Codec): Generated {
  const composer = new Composer(codec, assets);
  return {
    engine,
    assets,
    async inspect({ step, asset, inputs }) {
      if (step.kind !== 'segment') throw new Error(`a ${step.kind} is not animated`);

      const opening = inputs[step.request.first];
      const closing = inputs[step.request.last];
      if (!opening || !closing)
        throw new Error(`segment ${step.key} has no keyframes to be measured against`);

      const clip = await assets.path(asset);
      const probe = await codec.probe(clip);
      const measures = await composer.measure(clip, opening, closing);
      return { made: { kind: 'clip', asset, probe, measures } };
    },
  };
}

/** The film: its made clips joined by the composer. */
export function composing(codec: Codec, assets: Assets): Composed {
  const composer = new Composer(codec, assets);
  return { make: (step, state) => composer.compose(step, state) };
}
