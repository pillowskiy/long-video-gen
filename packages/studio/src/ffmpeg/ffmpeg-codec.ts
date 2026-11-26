import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { Codec, Cut } from '#codec.ts';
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
    const audio = await this.#ask(['-select_streams', 'a', '-show_entries', 'stream=index', path]);
    const stream = video.streams?.[0] ?? {};

    return {
      width: Number(stream.width),
      height: Number(stream.height),
      fps: ratio(String(stream.r_frame_rate ?? '0/1')),
      frames: Number(stream.nb_read_frames ?? 1),
      audio: (audio.streams?.length ?? 0) > 0,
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

  async join(cuts: Cut[], fps: number, out: string): Promise<void> {
    const probes = await Promise.all(cuts.map((cut) => this.probe(cut.path)));
    const [size] = probes;
    if (!size) throw new Error('nothing to join');

    const { width, height } = size;
    const withAudio = probes.every((probe) => probe.audio);
    const start = (cut: Cut) => (cut.dropFirst ? 1 : 0);

    const video = cuts.map(
      (cut, index) =>
        `[${index}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,` +
        `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=yuv420p,` +
        `trim=start_frame=${start(cut)},setpts=PTS-STARTPTS[v${index}]`,
    );
    const audio = withAudio
      ? cuts.map(
          (cut, index) =>
            `[${index}:a]atrim=start=${start(cut) / fps},asetpts=PTS-STARTPTS[a${index}]`,
        )
      : [];
    const streams = cuts
      .map((_, index) => (withAudio ? `[v${index}][a${index}]` : `[v${index}]`))
      .join('');
    const concat = `${streams}concat=n=${cuts.length}:v=1:a=${withAudio ? 1 : 0}${withAudio ? '[v][a]' : '[v]'}`;

    const { crf, preset, audioBitrate } = this.#options;
    const maps = withAudio
      ? ['-map', '[v]', '-map', '[a]', '-c:a', 'aac', '-b:a', audioBitrate]
      : ['-map', '[v]'];
    await this.#run([
      '-v',
      'error',
      ...cuts.flatMap((cut) => ['-i', cut.path]),
      '-filter_complex',
      [...video, ...audio, concat].join(';'),
      ...maps,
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
      out,
    ]);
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
