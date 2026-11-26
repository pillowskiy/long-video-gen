import { describe, expect, test } from 'vitest';

import { FfmpegCodec } from '#ffmpeg/ffmpeg-codec.ts';
import type { Probe } from '#film/events.ts';
import { fromUsd } from '#money.ts';

import { scene } from './studio.dsl.ts';

/** The longest run of a film's sound that is digital silence, in milliseconds, within its length. */
async function longestSilence(path: string, { sound }: Probe): Promise<number> {
  const rate = 48_000;
  const decoded = await new FfmpegCodec().sound(path, rate);
  // A decoder plays the encoder's padding after the last sample, past the length the film declares.
  const samples = decoded.subarray(0, Math.round((sound * rate) / 1000));
  let longest = 0;
  let run = 0;
  for (const sample of samples) {
    run = Math.abs(sample) < 1e-4 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return (1000 * longest) / rate;
}

describe('a film', { timeout: 60_000 }, () => {
  test('an idea becomes one film, its parts joined without repeated frames, its sound on the picture', async () => {
    const { person, film, assets } = scene();

    await person.drafts();
    await person.renders();

    const parts = film().view().parts;
    const made = parts.find((part) => part.kind === 'film')?.output;
    const clips = parts.flatMap((part) => (part.output?.kind === 'clip' ? [part.output] : []));
    if (made?.kind !== 'film') throw new Error('the film was not made');

    const path = await assets.path(made.asset);
    const silence = await longestSilence(path, made.probe);
    const silent = ({ frames, fps, sound }: Probe) => (1000 * frames) / fps - sound;
    const last = clips.at(-1);
    const frames = clips.reduce((sum, clip) => sum + clip.probe.frames, 0) - (clips.length - 1);
    expect(made.probe.frames).toBe(frames);
    expect(made.starts).toEqual([0, clips[0]?.probe.frames]);
    expect(silence).toBeLessThan(2);
    // The film's sound ends where its last clip's does, so none was lost or added at a seam.
    expect(silent(made.probe)).toBeCloseTo(last ? silent(last.probe) : 0, -1);
  });

  test('a clip that runs past its length is joined whole, so each seam keeps its keyframe', async () => {
    const { person, film } = scene({ overrun: 0.5 });

    await person.drafts();
    await person.renders();

    const parts = film().view().parts;
    const made = parts.find((part) => part.kind === 'film')?.output;
    const clips = parts.flatMap((part) => (part.output?.kind === 'clip' ? [part.output] : []));
    if (made?.kind !== 'film') throw new Error('the film was not made');

    expect(clips.every((clip) => clip.probe.frames > 24)).toBe(true);
    expect(made.probe.frames).toBe(clips.reduce((sum, clip) => sum + clip.probe.frames, 0) - 1);
  });

  test('a delivered clip that cannot be read fails its part instead of being polled forever', async () => {
    class Unreadable extends FfmpegCodec {
      override async probe(path: string) {
        if (path.endsWith('.mp4')) throw new Error('moov atom not found');
        return super.probe(path);
      }
    }
    const { person, film } = scene({ codec: new Unreadable() });

    await person.drafts();
    await person.renders();

    const { parts, run, spent } = film().view();
    const segments = parts.filter((part) => part.kind === 'segment');
    expect(segments.map((part) => part.status)).toEqual(['failed', 'failed']);
    expect(run.kind).toBe('idle');
    expect(spent).toBe(fromUsd(0.001 + 0.02 + 0.03 + 0.1));
  });

  test('a render spends what it quoted when nothing fails', async () => {
    const { person, film } = scene();
    await person.drafts();
    const quoted = film().quote().certain;

    await person.renders();

    expect(film().state.spent - fromUsd(0.001)).toBe(quoted);
  });

  test('a refused part waits while the rest of the film is made', async () => {
    const { person, film } = scene({
      script: (step) => (step.kind === 'segment' && step.of === 's1' ? { send: 'refuse' } : {}),
    });

    await person.drafts();
    await person.renders();

    const statuses = Object.fromEntries(
      film()
        .view()
        .parts.map((part) => [part.of ?? part.kind, part.status]),
    );
    expect(statuses).toMatchObject({ s1: 'failed', s2: 'made', film: 'waiting' });
  });

  test('an unknown outcome is held, never sent again', async () => {
    const { person, film, fal } = scene({
      script: (step, attempt) =>
        step.kind === 'segment' && step.of === 's1' && attempt === 1 ? { send: 'unknown' } : {},
    });

    await person.drafts();
    await person.renders();

    const s1 = film()
      .view()
      .parts.find((part) => part.of === 's1');
    expect(s1?.status).toBe('unknown');
    expect(fal.received.filter((each) => each.key === s1?.key)).toHaveLength(1);
    expect(film().view().reserved).toBe(fromUsd(0.05));
  });

  test('a transient failure is tried again and the film still finishes', async () => {
    const { person, film } = scene({
      script: (step, attempt) =>
        step.kind === 'segment' && attempt === 1 ? { result: 'transient' } : {},
    });

    await person.drafts();
    await person.renders();

    const made = film()
      .view()
      .parts.find((part) => part.kind === 'film');
    expect(made?.status).toBe('made');
  });

  test('a retake costs one part, and the rest of the film is kept', async () => {
    const { person, film, fal } = scene();
    await person.drafts();
    await person.renders();
    const before = fal.received.length;

    const revision = person.considers((description) => ({ ...description, takes: { s2: 1 } }));
    person.applies(revision);
    await person.renders();

    expect(revision.quote.certain).toBe(fromUsd(0.05));
    expect(fal.received.slice(before).map((each) => each.kind)).toEqual(['segment']);
    expect(
      film()
        .view()
        .parts.find((part) => part.kind === 'film')?.status,
    ).toBe('made');
  });

  test('the budget halts a render before it would overspend', async () => {
    const { person, film } = scene();
    await person.drafts();

    await person.renders(fromUsd(0.06));

    const { run, spent, reserved } = film().view();
    expect(run).toMatchObject({ kind: 'halted', reason: 'budget' });
    expect(spent - fromUsd(0.001) + reserved).toBeLessThanOrEqual(fromUsd(0.06));
  });

  test('stopping at keyframes draws the pictures and animates nothing', async () => {
    const { person, fal } = scene();
    await person.drafts();

    await person.renders(fromUsd(10), 'keyframes');

    expect(new Set(fal.received.map((each) => each.kind))).toEqual(
      new Set(['writer', 'reference', 'keyframe']),
    );
  });
});
