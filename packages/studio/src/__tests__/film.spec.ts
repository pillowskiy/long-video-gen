import { readFile } from 'node:fs/promises';

import { describe, expect, test } from 'vitest';

import { levelOf, measuresSchema } from '#composer/measures.ts';
import { FfmpegCodec } from '#ffmpeg/ffmpeg-codec.ts';
import type { Probe } from '#film/events.ts';
import type { Film } from '#film/film.ts';
import { toRemakes } from '#film/remakes.ts';
import { thresholdDefaults } from '#models/thresholds.ts';
import { fromUsd } from '#money.ts';
import { testExtend, testProfile } from '#testing/profile.ts';

import { rewrite } from './changes.dsl.ts';
import { scene } from './studio.dsl.ts';

const codec = new FfmpegCodec();

const joined = (film: Film) => {
  const parts = film.view().parts;
  const output = parts.find((part) => part.kind === 'film')?.output;
  if (output?.kind !== 'film') throw new Error('the film was not made');

  const clips = parts.flatMap((part) =>
    part.kind === 'segment' && part.output?.kind === 'clip' ? [part.output] : [],
  );
  return { output, clips };
};

/** What the film's judge part found: its measures and the verdicts on its seams and parts. */
const judged = (film: Film) => {
  const output = film.view().parts.find((part) => part.kind === 'judge')?.output;
  if (output?.kind !== 'verdicts') throw new Error('the film was not judged');

  return output;
};

const statuses = (film: Film) =>
  Object.fromEntries(
    film
      .view()
      .parts.filter((part) => part.kind === 'segment' || part.kind === 'film')
      .map((part) => [part.of ?? part.kind, part.status]),
  );

/** The longest run of a film's sound that is digital silence, in milliseconds, within its length. */
async function longestSilence(path: string, { sound }: Probe): Promise<number> {
  const rate = 48_000;
  const decoded = await codec.sound(path, rate);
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
  test('an idea becomes one film: no frame repeated, its sound on the picture, its seams smooth', async () => {
    const { person, film, assets } = scene();

    await person.drafts(3);
    await person.renders();

    const { output, clips } = joined(film());
    const path = await assets.path(output.asset);
    const silence = await longestSilence(path, output.probe);
    const frames = clips.map((clip) => clip.probe.frames);
    const silent = ({ frames, fps, sound }: Probe) => (1000 * frames) / fps - sound;
    const last = clips.at(-1);
    expect(output.probe.frames).toBe(frames.reduce((sum, each) => sum + each, 0) - 2);
    expect(output.starts).toEqual([0, frames[0], (frames[0] ?? 0) + (frames[1] ?? 0) - 1]);
    expect(silence).toBeLessThan(2);
    // The film's sound ends where its last clip's does, so none was lost or added at a seam.
    expect(silent(output.probe)).toBeCloseTo(last ? silent(last.probe) : 0, -1);
    const { seams, parts } = judged(film());
    expect(seams.map((seam) => seam.ok)).toEqual([true, true]);
    expect(parts.every((part) => part.ok)).toBe(true);

    // The scrubber's sheet: a thumbnail for every second, in one image.
    const seconds = output.probe.frames / output.probe.fps;
    const { thumbnails } = output;
    const sprite = await assets.path(thumbnails.sprite);
    const sheet = await codec.probe(sprite);
    expect(thumbnails.count).toBe(Math.ceil(seconds));
    expect(sheet.width).toBe(thumbnails.columns * thumbnails.width);
    expect(sheet.height).toBe(Math.ceil(thumbnails.count / thumbnails.columns) * thumbnails.height);
  });

  test('the sound a part hears from the one before lasts the motion asked, though that sound ends early', async () => {
    const { person, film, assets, profile } = scene();

    await person.drafts(3);
    await person.renders();

    const sounds = film()
      .view()
      .parts.flatMap((part) => (part.output?.kind === 'sound' ? [part.output.asset] : []));
    const paths = await Promise.all(sounds.map((asset) => assets.path(asset)));
    const probes = await Promise.all(paths.map((path) => codec.probe(path)));
    const asked = profile.motion * 1000;
    expect(probes.map((probe) => probe.sound)).toEqual([asked, asked]);
  });

  test('a part 6 dB louder than the part before starts at its level and comes up to its own', async () => {
    const { person, film, assets } = scene({
      profile: testProfile({ segment: 2 }),
      script: (step) => (step.kind === 'segment' && step.of === 's2' ? { louder: 6 } : {}),
    });

    await person.drafts(4);
    await person.renders();

    const { output } = joined(film());
    const path = await assets.path(output.asset);
    const rate = 48_000;
    const samples = await codec.sound(path, rate);
    const seam = (output.starts[1] ?? 0) / output.probe.fps;
    const levelOver = (from: number, to: number) =>
      levelOf(samples, Math.round(from * rate), Math.round(to * rate));
    const before = levelOver(seam - 0.5, seam);
    const step = levelOver(seam, seam + 0.5) - before;
    const risen = levelOver(seam + 1.2, seam + 1.7) - before;
    // Halfway back up after half a second, the ramp leaves about 1.6 dB in that half second.
    expect(Math.abs(step)).toBeLessThan(2);
    expect(risen).toBeCloseTo(6, 0);
    expect(judged(film()).seams[0]?.checks.level.ok).toBe(true);
  });

  test('a seam where the motion jumps is judged failed, and only that seam', async () => {
    const { person, film, assets } = scene({
      script: (step) => (step.kind === 'segment' && step.of === 's3' ? { pan: 8 } : {}),
    });

    await person.drafts(3);
    await person.renders();

    const { output } = joined(film());
    const { seams, measures: kept } = judged(film());
    const path = await assets.path(kept);
    const text = await readFile(path, 'utf8');
    const measures = measuresSchema.parse(JSON.parse(text));
    expect(seams.map((seam) => seam.ok)).toEqual([true, false]);
    expect(seams[1]?.checks.camera.ok).toBe(false);
    expect(measures.cameraX).toHaveLength(output.probe.frames);
  });

  test('new thresholds judge a made film again, without joining it or sending anything', async () => {
    const { person, film, fal, app, history } = scene();
    await person.drafts();
    await person.renders();
    const sent = fal.received.length;
    const joinedBefore = joined(film()).output;

    app.calibrates({ ...thresholdDefaults, dip: -1 });
    await person.renders();

    const made = history.flatMap((event) => (event.type === 'step-made' ? [event.data] : []));
    const films = made.filter((each) => each.output.kind === 'film');
    expect(fal.received).toHaveLength(sent);
    expect(films).toHaveLength(1);
    expect(joined(film()).output).toEqual(joinedBefore);
    expect(judged(film()).seams.map((seam) => seam.checks.sound.ok)).toEqual([false]);
  });

  test('in debug mode the film comes again with its measures under it and a failed seam framed red', async () => {
    const { person, film, assets } = scene({
      script: (step) => (step.kind === 'segment' && step.of === 's2' ? { pan: 8 } : {}),
      profile: testProfile({ debug: { width: 320 } }),
    });

    await person.drafts();
    await person.renders();

    const { output } = joined(film());
    const drawn = film()
      .view()
      .parts.find((part) => part.kind === 'debug')?.output;
    if (drawn?.kind !== 'debug') throw new Error('the debug film was not made');
    const path = await assets.path(drawn.asset);
    const debug = await codec.probe(path);
    const seam = judged(film()).seams[0]?.frame ?? 0;
    let corner: number[] = [];
    let frame = 0;
    for await (const picture of codec.frames(path, 320, 'rgb')) {
      if (frame === seam) corner = [...picture.data.subarray(0, 3)];
      frame += 1;
    }
    expect(debug.frames).toBe(output.probe.frames);
    expect(debug.height).toBe(180 + 276);
    expect(debug.sound).toBe(output.probe.sound);
    expect(corner[0]).toBeGreaterThan(200);
    expect(corner[1]).toBeLessThan(120);
  });

  test('a film continued by extend is joined without its repeats: no frame twice, seams smooth, sound on the picture', async () => {
    const base = testProfile();
    const profile = testProfile({
      segment: 2,
      motion: 2,
      models: { ...base.models, segment: testExtend },
    });
    const { person, film, assets } = scene({ profile });

    await person.drafts(6);
    await person.renders();

    const { output, clips } = joined(film());
    const path = await assets.path(output.asset);
    const silence = await longestSilence(path, output.probe);
    const [opened, ...extended] = clips.map((clip) => clip.probe.frames);
    // Each extended clip opens with 1.625 s, 39 frames, of the clip before it.
    const repeat = Math.round(1.625 * 24);
    expect(extended).toEqual([2 * 24 + repeat, 2 * 24 + repeat]);
    expect(output.probe.frames).toBe(
      (opened ?? 0) + extended.reduce((sum, frames) => sum + frames - repeat, 0),
    );
    expect(judged(film()).seams.map((seam) => seam.ok)).toEqual([true, true]);
    expect(silence).toBeLessThan(2);
  });

  test('a clip that runs past its length is joined whole', async () => {
    const { person, film } = scene({ overrun: 0.5 });

    await person.drafts();
    await person.renders();

    const { output, clips } = joined(film());
    expect(clips.every((clip) => clip.probe.frames > 24)).toBe(true);
    expect(output.probe.frames).toBe(clips.reduce((sum, clip) => sum + clip.probe.frames, 0) - 1);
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

    const { run, spent } = film().view();
    expect(statuses(film())).toEqual({ s1: 'failed', s2: 'waiting', film: 'waiting' });
    expect(run.kind).toBe('idle');
    expect(spent).toBe(fromUsd(0.001 + 0.02 + 0.01 + 0.05));
  });

  test('a render spends what it quoted when nothing fails', async () => {
    const { person, film } = scene();
    await person.drafts();
    const quoted = film().quote().certain;

    await person.renders();

    expect(film().state.spent - fromUsd(0.001)).toBe(quoted);
  });

  test('a refused part holds back every part after it', async () => {
    const { person, film, fal } = scene({
      script: (step) => (step.kind === 'segment' && step.of === 's2' ? { send: 'refuse' } : {}),
    });

    await person.drafts(3);
    await person.renders();

    expect(statuses(film())).toEqual({ s1: 'made', s2: 'failed', s3: 'waiting', film: 'waiting' });
    expect(fal.received.filter((each) => each.kind === 'segment')).toHaveLength(2);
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
      .parts.find((part) => part.of === 's1' && part.kind === 'segment');
    expect(s1?.status).toBe('unknown');
    expect(fal.received.filter((each) => each.kind === 'segment')).toHaveLength(1);
    expect(film().view().reserved).toBe(fromUsd(0.05));
  });

  test('a transient failure is tried again and the film still finishes', async () => {
    const { person, film } = scene({
      script: (step, attempt) =>
        step.kind === 'segment' && attempt === 1 ? { result: 'transient' } : {},
    });

    await person.drafts();
    await person.renders();

    expect(statuses(film()).film).toBe('made');
  });

  test('a part remade in place makes that part alone and rejoins the film, the parts after it untouched', async () => {
    const { person, film, fal } = scene();
    await person.drafts(3);
    await person.renders();
    const before = fal.received.length;
    const kept = joined(film()).clips.at(-1);

    const revision = person.considers((description) => toRemakes(description, 's2').inPlace);
    person.applies(revision);
    await person.renders();

    const sent = fal.received.slice(before);
    const { clips } = joined(film());
    expect(revision.quote.certain).toBe(fromUsd(0.05));
    expect(sent.map((each) => `${each.kind}:${each.of}`)).toEqual(['segment:s2']);
    expect(clips.at(-1)).toEqual(kept);
    expect(judged(film()).seams.every((seam) => seam.ok)).toBe(true);
  });

  test('after a part is remade in place, a part after it rewritten is made alone, the remade part kept', async () => {
    const { person, film, fal } = scene();
    await person.drafts(4);
    await person.renders();
    person.applies(person.considers((description) => toRemakes(description, 's2').inPlace));
    await person.renders();
    const before = fal.received.length;
    const remade = joined(film()).clips[1];

    person.applies(person.considers(rewrite('s3', { action: 'the fox stops and looks back' })));
    await person.renders();

    const sent = fal.received.slice(before);
    expect(sent.map((each) => `${each.kind}:${each.of}`)).toEqual(['segment:s3', 'segment:s4']);
    expect(joined(film()).clips[1]).toEqual(remade);
  });

  test('a part rewritten after it was remade in place is made once, with every part after it', async () => {
    const { person, fal } = scene();
    await person.drafts(3);
    await person.renders();
    person.applies(person.considers((description) => toRemakes(description, 's2').inPlace));
    await person.renders();
    const before = fal.received.length;

    const revision = person.considers(rewrite('s2', { action: 'the fox stops and looks back' }));
    person.applies(revision);
    await person.renders();

    const sent = fal.received.slice(before);
    expect(revision.quote.certain).toBe(fromUsd(2 * 0.05));
    expect(sent.map((each) => `${each.kind}:${each.of}`)).toEqual(['segment:s2', 'segment:s3']);
  });

  test('a part remade with its tail makes it and every part after it, and keeps the parts before', async () => {
    const { person, fal } = scene();
    await person.drafts(3);
    await person.renders();
    const before = fal.received.length;

    const revision = person.considers((description) => toRemakes(description, 's2').withTail);
    person.applies(revision);
    await person.renders();

    const sent = fal.received.slice(before);
    expect(revision.quote.certain).toBe(fromUsd(2 * 0.05));
    expect(sent.map((each) => `${each.kind}:${each.of}`)).toEqual(['segment:s2', 'segment:s3']);
  });

  test('the budget halts a render before it would overspend', async () => {
    const { person, film } = scene();
    await person.drafts();

    await person.renders(fromUsd(0.06));

    const { run, spent, reserved } = film().view();
    expect(run).toMatchObject({ kind: 'halted', reason: 'budget' });
    expect(spent - fromUsd(0.001) + reserved).toBeLessThanOrEqual(fromUsd(0.06));
  });

  test('stopping at keyframes draws the look, priced before and paid after, and animates nothing', async () => {
    const { person, fal, film } = scene();
    await person.drafts();
    const priced = film().view().look;

    await person.renders(fromUsd(10), 'keyframes');

    expect(new Set(fal.received.map((each) => each.kind))).toEqual(
      new Set(['writer', 'reference', 'keyframe']),
    );
    expect(priced).toEqual({ certain: fromUsd(0.03), spent: 0 });
    expect(film().view().look).toEqual({ certain: 0, spent: fromUsd(0.03) });
  });
});
