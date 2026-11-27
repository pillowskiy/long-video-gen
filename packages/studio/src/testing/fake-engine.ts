import { execFile } from 'node:child_process';
import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

import type { Checked, Dispatch, Engine, Produced, Sent } from '#engine.ts';
import type { PaidStep, StepKey } from '#film/steps.ts';

import { draftFor } from './writer.ts';

const exec = promisify(execFile);

/** How the stand-in provider treats one attempt of a step: by default it accepts and makes it. */
export type Behaviour = {
  send?: 'accept' | 'refuse' | 'unknown';
  result?: 'done' | 'transient' | 'refused';
  /** How many pixels a frame the picture of a clip it makes pans by. */
  pan?: number;
  /** How many dB louder than the others the tone under a clip it makes is. */
  louder?: number;
};

export type Script = (step: PaidStep, attempt: number) => Behaviour;

export type Received = { key: StepKey; kind: PaidStep['kind']; of?: string; attempt: number };

export type FakeEngineOptions = {
  /** Where the stand-in keeps the media it makes. */
  directory: string;
  script?: Script;
  /** How many looks a request takes before it is done. */
  polls?: number;
  /** The side of the small frames it makes, in pixels. */
  size?: { width: number; height: number };
  /** Seconds a clip runs past the length asked for, as H3 Max may. */
  overrun?: number;
};

// A clip pans its opening frame this many pixels a frame, and its sound ends this many seconds
// before its picture, as every real clip's does.
const PAN = 2;
const QUIET = 0.015;
const TONE = 'sine=frequency=440:sample_rate=48000';
// Extend's continuation opens with this many seconds of its source's end.
const REPEAT = 1.625;

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

/**
 * A stand-in for the generation provider that makes real, small media with ffmpeg: a picture is a
 * coloured grain, a clip pans the frame it opens on with a tone under it, so a continuation goes on
 * exactly where the clip before ended. It remembers every POST it received.
 */
export class FakeEngine implements Engine {
  readonly received: Received[] = [];
  readonly #accepted = new Map<string, { dispatch: Dispatch; attempt: number; polled: number }>();
  readonly #directory: string;
  readonly #script: Script;
  readonly #polls: number;
  readonly #size: { width: number; height: number };
  readonly #overrun: number;

  constructor({
    directory,
    script = () => ({}),
    polls = 1,
    size = { width: 128, height: 72 },
    overrun = 0,
  }: FakeEngineOptions) {
    this.#directory = directory;
    this.#script = script;
    this.#polls = polls;
    this.#size = size;
    this.#overrun = overrun;
  }

  async send(dispatch: Dispatch): Promise<Sent> {
    const { step } = dispatch;
    const attempt = this.received.filter((each) => each.key === step.key).length + 1;
    this.received.push({
      key: step.key,
      kind: step.kind,
      ...('of' in step ? { of: step.of } : {}),
      attempt,
    });

    const behaviour = this.#script(step, attempt);
    if (behaviour.send === 'refuse')
      return { outcome: 'refused', reason: 'the stand-in refused it' };
    if (behaviour.send === 'unknown')
      return { outcome: 'unknown', reason: 'the stand-in lost the answer' };

    const requestId = `${step.key}:${attempt}`;
    this.#accepted.set(requestId, { dispatch, attempt, polled: 0 });
    return { outcome: 'accepted', requestId };
  }

  async check(step: PaidStep, _model: unknown, requestId: string): Promise<Checked> {
    const request = this.#accepted.get(requestId);
    if (!request) return { outcome: 'failed', kind: 'refused', reason: `no request ${requestId}` };

    request.polled += 1;
    if (request.polled < this.#polls) return { outcome: 'running' };

    const behaviour = this.#script(step, request.attempt);
    if (behaviour.result === 'transient')
      return { outcome: 'failed', kind: 'transient', reason: 'a stand-in 503' };
    if (behaviour.result === 'refused')
      return { outcome: 'failed', kind: 'refused', reason: 'a stand-in 422' };

    const produced = await this.#produce(request.dispatch, behaviour);
    return { outcome: 'done', produced };
  }

  async #produce({ step, seed, files }: Dispatch, behaviour: Behaviour): Promise<Produced> {
    await mkdir(this.#directory, { recursive: true });
    if (step.kind === 'writer')
      return { kind: 'text', text: JSON.stringify(draftFor(step.request)) };

    const { width, height } = this.#size;
    if (step.kind === 'segment') {
      const out = join(this.#directory, `${step.key}.mp4`);
      const made = await exists(out);
      if (made) return { kind: 'file', source: { path: out }, mime: 'video/mp4' };

      const seconds = step.request.seconds + this.#overrun;
      const pan = (behaviour.pan ?? PAN) / width;
      const opening = step.request.first && files[step.request.first];
      const source = step.request.motion && files[step.request.motion.clip];
      const tone = `${TONE}${behaviour.louder ? `,volume=${behaviour.louder}dB` : ''}`;
      if (opening) await this.#pan(opening, seconds, pan, tone, out);
      else if (source) await this.#extend(source, seconds, pan, tone, out);
      return { kind: 'file', source: { path: out }, mime: 'video/mp4' };
    }

    const out = join(this.#directory, `${step.key}.png`);
    const made = await exists(out);
    if (!made) {
      const colour = (seed % 0xffffff).toString(16).padStart(6, '0');
      await exec('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=0x${colour}:s=${width}x${height},noise=alls=80:allf=u:all_seed=${seed % 2 ** 31}`,
        '-frames:v',
        '1',
        out,
      ]);
    }
    return { kind: 'file', source: { path: out }, mime: 'image/png' };
  }

  /** A clip that pans the frame it opens on, with a tone under it that ends a little early. */
  async #pan(first: string, seconds: number, pan: number, tone: string, out: string) {
    const { width, height } = this.#size;
    await exec('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-framerate',
      '24',
      '-loop',
      '1',
      '-t',
      String(seconds),
      '-i',
      first,
      '-f',
      'lavfi',
      '-t',
      String(seconds - QUIET),
      '-i',
      tone,
      '-filter_complex',
      `[0:v]scale=${width}:${height},scroll=horizontal=${pan},format=yuv420p[v]`,
      '-map',
      '[v]',
      '-map',
      '1:a',
      '-t',
      String(seconds),
      '-c:v',
      'libx264',
      // Nearly lossless, so a continuation opens on the very frame the clip before ended on.
      '-crf',
      '1',
      '-c:a',
      'aac',
      out,
    ]);
  }

  /** As extend does: the source's last 1.625 s again, then the pan going on from its last frame. */
  async #extend(source: string, seconds: number, pan: number, tone: string, out: string) {
    const { width, height } = this.#size;
    const last = `${out}.last.png`;
    await exec('ffmpeg', ['-v', 'error', '-y', '-sseof', '-1', '-i', source, '-update', '1', last]);

    const { stdout } = await exec('ffprobe', [
      '-v',
      'error',
      '-count_frames',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=nb_read_frames',
      '-of',
      'csv=p=0',
      source,
    ]);
    const frames = Number(stdout.trim());
    const repeated = Math.round(REPEAT * 24);
    const fresh = Math.round(seconds * 24);
    await exec('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      source,
      '-framerate',
      '24',
      '-loop',
      '1',
      '-t',
      String((fresh + 1) / 24),
      '-i',
      last,
      '-f',
      'lavfi',
      '-t',
      String((repeated + fresh) / 24 - QUIET),
      '-i',
      tone,
      '-filter_complex',
      `[0:v]scale=${width}:${height},format=yuv420p,trim=start_frame=${frames - repeated},` +
        `setpts=PTS-STARTPTS[repeat];[1:v]scale=${width}:${height},scroll=horizontal=${pan},` +
        `format=yuv420p,trim=start_frame=1:end_frame=${fresh + 1},setpts=PTS-STARTPTS[new];` +
        `[repeat][new]concat=n=2:v=1:a=0[v]`,
      '-map',
      '[v]',
      '-map',
      '2:a',
      '-c:v',
      'libx264',
      '-crf',
      '1',
      '-c:a',
      'aac',
      out,
    ]);
  }
}
