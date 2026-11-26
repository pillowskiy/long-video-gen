import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { Codec, Join } from '#codec.ts';
import type { Probe } from '#film/events.ts';

const exec = promisify(execFile);

export type FfmpegOptions = {
  ffmpeg: string;
  ffprobe: string;
  /** x264 quality of the one final encode; lower is better. */
  crf: number;
  preset: string;
  audioBitrate: string;
  /** The size two images are scaled to before SSIM compares them. */
  compareAt: { width: number; height: number };
};

export const ffmpegDefaults: FfmpegOptions = {
  ffmpeg: 'ffmpeg',
  ffprobe: 'ffprobe',
  crf: 18,
  preset: 'medium',
  audioBitrate: '192k',
  compareAt: { width: 256, height: 144 },
};

type Streams = { streams?: Array<Record<string, string | number | undefined>> };

const BUFFER = 64 * 1024 * 1024;

const ratio = (value: string) => {
  const [top = '0', bottom = '1'] = value.split('/');
  return Number(top) / Number(bottom);
};

// Seconds as ffmpeg reads them, without the exponent JavaScript writes for tiny numbers.
const seconds = (value: number) => value.toFixed(6);

/** The codec on the local ffmpeg and ffprobe binaries, always called with argument arrays. */
export class FfmpegCodec implements Codec {
  readonly #options: FfmpegOptions;

  constructor(options: Partial<FfmpegOptions> = {}) {
    this.#options = { ...ffmpegDefaults, ...options };
  }

  async probe(path: string): Promise<Probe> {
    const video = await this.#ask([
      '-count_frames',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,r_frame_rate,nb_read_frames',
      path,
    ]);
    const audio = await this.#ask([
      '-select_streams',
      'a:0',
      '-show_entries',
      'stream=duration',
      path,
    ]);
    const stream = video.streams?.[0] ?? {};
    const sound = Number(audio.streams?.[0]?.duration ?? 0);

    return {
      width: Number(stream.width),
      height: Number(stream.height),
      fps: ratio(String(stream.r_frame_rate ?? '0/1')),
      frames: Number(stream.nb_read_frames ?? 1),
      sound: Math.round(sound * 1000),
    };
  }

  async frame(path: string, at: 'first' | 'last', out: string): Promise<void> {
    const args =
      at === 'first'
        ? ['-i', path, '-frames:v', '1', out]
        : ['-sseof', '-1', '-i', path, '-update', '1', out];
    await this.#run(['-v', 'error', ...args]);
  }

  async similarity(a: string, b: string): Promise<number> {
    const { width, height } = this.#options.compareAt;
    const scale = `scale=${width}:${height},format=gray`;
    const graph = `[0:v]${scale}[a];[1:v]${scale}[b];[a][b]ssim`;
    const { stderr } = await this.#run(['-i', a, '-i', b, '-lavfi', graph, '-f', 'null', '-']);
    const found = /All:([\d.]+)/.exec(stderr);
    if (!found?.[1]) throw new Error(`ffmpeg gave no SSIM for ${a} and ${b}`);

    return Number(found[1]);
  }

  async join({ cuts, width, height, fps, sound }: Join, out: string): Promise<void> {
    const video = cuts.map(
      (cut, index) =>
        `[${index}:v]fps=${fps},crop=${width}:${height},setsar=1,format=yuv420p,` +
        `trim=start_frame=${cut.drop},setpts=PTS-STARTPTS[v${index}]`,
    );
    const audio = cuts.map(
      ({ sound }, index) =>
        `[${index}:a]atrim=start=${seconds(sound.from)}:end=${seconds(sound.to)},` +
        `asetpts=PTS-STARTPTS[a${index}]`,
    );
    const pictures = `${cuts.map((_, index) => `[v${index}]`).join('')}concat=n=${cuts.length}:v=1:a=0[v]`;
    const sounds = `${cuts.map((_, index) => `[a${index}]`).join('')}concat=n=${cuts.length}:v=0:a=1[a]`;

    const graph = sound ? [...video, pictures, ...audio, sounds] : [...video, pictures];
    const maps = sound
      ? ['-map', '[v]', '-map', '[a]', '-c:a', 'aac', '-b:a', this.#options.audioBitrate]
      : ['-map', '[v]'];
    await this.#run([
      '-v',
      'error',
      ...cuts.flatMap((cut) => ['-i', cut.path]),
      '-filter_complex',
      graph.join(';'),
      ...maps,
      ...this.#encoding(),
      out,
    ]);
  }

  async sound(path: string, rate: number): Promise<Float32Array> {
    const args = ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'];
    const { stdout } = await exec(this.#options.ffmpeg, args, {
      maxBuffer: BUFFER,
      encoding: 'buffer',
    });
    const copy = new Uint8Array(stdout);
    return new Float32Array(copy.buffer, 0, Math.floor(copy.byteLength / 4));
  }

  #encoding(): string[] {
    const { crf, preset } = this.#options;
    return [
      '-c:v',
      'libx264',
      '-crf',
      String(crf),
      '-preset',
      preset,
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    ];
  }

  #run(args: string[]) {
    return exec(this.#options.ffmpeg, ['-hide_banner', '-y', ...args], { maxBuffer: BUFFER });
  }

  async #ask(args: string[]): Promise<Streams> {
    const { stdout } = await exec(this.#options.ffprobe, ['-v', 'error', '-of', 'json', ...args], {
      maxBuffer: BUFFER,
    });
    return JSON.parse(stdout);
  }
}
