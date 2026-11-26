import { join } from 'node:path';

import type { Assets } from '#assets.ts';
import type { Codec } from '#codec.ts';
import { Composer, type ComposerOptions } from '#composer/composer.ts';
import { scratch } from '#composer/scratch.ts';
import type { Engine, Produced } from '#engine.ts';
import { describe, type Description, draftSchema } from '#film/description.ts';
import type { Asset, Output } from '#film/events.ts';
import type { FilmState } from '#film/state.ts';
import type { LocalStep, PaidStep, StepKey } from '#film/steps.ts';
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

/** A step made here from what its inputs made; a throw breaks it. */
export type Local = { make(step: LocalStep, state: FilmState): Promise<Output> };

/** How each kind of step is made; the app that runs renders builds it from its engine, codec and assets. */
export type Stages = {
  writer: Generated;
  reference: Generated;
  keyframe: Generated;
  segment: Generated;
  frame: Local;
  tail: Local;
  sound: Local;
  film: Local;
  judge: Local;
  debug: Local;
};

/**
 * The writer: its draft is read at the edge and completed with the idea it was given and no takes
 * yet; a draft outside the schema is refused, still paid.
 */
export function writing(engine: Engine, assets: Assets): Generated {
  return {
    engine,
    assets,
    async inspect({ step, produced, asset, profile }) {
      if (step.kind !== 'writer') throw new Error(`a ${step.kind} is not written`);
      if (produced.kind !== 'text') return { refused: 'the writer did not answer with text' };

      let raw: unknown;
      try {
        raw = JSON.parse(produced.text);
      } catch {
        return { refused: 'the writer did not answer with JSON' };
      }

      const draft = draftSchema.safeParse(raw);
      if (!draft.success)
        return { refused: draft.error.issues.map((each) => each.message).join('; ') };

      const description = { idea: step.request.idea, ...draft.data, takes: {} };
      const read = describe(limitsFor(profile)).safeParse(description);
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

/** Segments: a clip is probed, so the composer knows its frames and the length of its sound. */
export function animating(engine: Engine, assets: Assets, codec: Codec): Generated {
  return {
    engine,
    assets,
    async inspect({ asset }) {
      const clip = await assets.path(asset);
      const probe = await codec.probe(clip);
      return { made: { kind: 'clip', asset, probe } };
    },
  };
}

/** A clip's last frame, its last seconds and their sound: what the next segment opens on, sees and hears. */
export function framing(codec: Codec, assets: Assets): Local {
  return {
    make: (step, state) =>
      scratch(async (directory): Promise<Output> => {
        const cut = step.kind === 'frame' || step.kind === 'tail' || step.kind === 'sound';
        if (!cut) throw new Error(`a ${step.kind} is not cut from a clip`);

        const fact = state.steps[step.request.clip];
        if (fact?.state !== 'made' || fact.output.kind !== 'clip')
          throw new Error(`clip ${step.request.clip} is not made`);

        const clip = await assets.path(fact.output.asset);
        if (step.kind === 'frame') {
          const out = join(directory, 'last.png');
          await codec.frame(clip, out);
          const asset = await assets.put({ path: out }, 'image/png');
          return { kind: 'image', asset };
        }

        if (step.kind === 'sound') {
          const out = join(directory, 'sound.wav');
          await codec.tailSound(clip, step.request.seconds, out);
          const asset = await assets.put({ path: out }, 'audio/wav');
          return { kind: 'sound', asset };
        }

        const out = join(directory, 'tail.mp4');
        await codec.tail(clip, step.request.seconds, out);
        const asset = await assets.put({ path: out }, 'video/mp4');
        const kept = await assets.path(asset);
        const probe = await codec.probe(kept);
        return { kind: 'clip', asset, probe };
      }),
  };
}

/** The film: its made clips joined by the composer. */
export function composing(
  codec: Codec,
  assets: Assets,
  options: Partial<ComposerOptions> = {},
): Local {
  const composer = new Composer(codec, assets, options);
  return {
    make(step, state) {
      if (step.kind !== 'film') throw new Error(`a ${step.kind} is not composed`);

      return composer.compose(step, state);
    },
  };
}

/** The film's measures and verdicts, by the thresholds its step carries. */
export function judging(codec: Codec, assets: Assets): Local {
  const composer = new Composer(codec, assets);
  return {
    make(step, state) {
      if (step.kind !== 'judge') throw new Error(`a ${step.kind} is not judged`);

      return composer.judge(step, state);
    },
  };
}

/** The debug film: the film with a panel of its measures under it and every seam framed by its verdict. */
export function debugging(codec: Codec, assets: Assets): Local {
  const composer = new Composer(codec, assets);
  return {
    make(step, state) {
      if (step.kind !== 'debug') throw new Error(`a ${step.kind} is not a debug film`);

      return composer.debug(step, state);
    },
  };
}
