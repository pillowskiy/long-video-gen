import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';

import type { Codec, Join, Ramp, Raster, Sheet } from '#codec.ts';
import type { Probe } from '#film/events.ts';

const exec = promisify(execFile);

export type FfmpegOptions = {
  ffmpeg: string;
  ffprobe: string;
  /** x264 quality of every encode; lower is better. */
  crf: number;
  preset: string;
  audioBitrate: string;
};

export const ffmpegDefaults: FfmpegOptions = {
  ffmpeg: 'ffmpeg',
  ffprobe: 'ffprobe',
  crf: 18,
  preset: 'medium',
  audioBitrate: '192k',
};

type Streams = { streams?: Array<Record<string, string | number | undefined>> };

const BUFFER = 64 * 1024 * 1024;

const ratio = (value: string) => {
  const [top = '0', bottom = '1'] = value.split('/');
  return Number(top) / Number(bottom);
};

// Seconds as ffmpeg reads them, without the exponent JavaScript writes for tiny numbers.
const seconds = (value: number) => value.toFixed(6);

/** Waits for a child to exit, with why it failed when it did. */
function exited(child: ChildProcess, doing: string): Promise<Error | undefined> {
  const errors: Buffer[] = [];
  child.stderr?.on('data', (chunk: Buffer) => errors.push(chunk));

  return new Promise((resolve) => {
    child.on('error', resolve);
    child.on('close', (code) => {
      const reason = Buffer.concat(errors).toString().trim() || `exit ${code}`;
      resolve(code === 0 ? undefined : new Error(`ffmpeg failed ${doing}: ${reason}`));
    });
  });
}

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

  async frame(path: string, out: string): Promise<void> {
    await this.#run(['-v', 'error', '-sseof', '-1', '-i', path, '-update', '1', out]);
  }

  async thumbnails(
    path: string,
    { every, width, columns, count }: Sheet,
    out: string,
  ): Promise<void> {
    const rows = Math.ceil(count / columns);
    const filter = `fps=1/${every},scale=${width}:-2,tile=${columns}x${rows}`;
    await this.#run(['-v', 'error', '-i', path, '-vf', filter, '-frames:v', '1', '-q:v', '4', out]);
  }

  async tail(path: string, length: number, out: string): Promise<void> {
    await this.#run([
      '-v',
      'error',
      '-sseof',
      seconds(-length),
      '-i',
      path,
      ...this.#encoding(),
      '-c:a',
      'aac',
      '-b:a',
      this.#options.audioBitrate,
      out,
    ]);
  }

  async tailSound(path: string, length: number, out: string): Promise<void> {
    // A clip's sound ends a little before its picture, so the cut is measured from the sound's end.
    const { sound } = await this.probe(path);
    const from = Math.max(0, sound / 1000 - length);
    await this.#run([
      '-v',
      'error',
      '-ss',
      seconds(from),
      '-i',
      path,
      '-vn',
      '-t',
      seconds(length),
      out,
    ]);
  }

  async join({ cuts, width, height, fps, sound }: Join, out: string): Promise<void> {
    const video = cuts.map(
      (cut, index) =>
        `[${index}:v]fps=${fps},crop=${width}:${height},setsar=1,format=yuv420p,` +
        `trim=start_frame=${cut.drop},setpts=PTS-STARTPTS[v${index}]`,
    );
    // The volume filter takes a factor; the ramp's gain in dB returns linearly to none, read each frame.
    const ramp = (level?: Ramp) =>
      level
        ? `,volume=eval=frame:volume='pow(10,${level.db}*max(0,1-t/${seconds(level.seconds)})/20)'`
        : '';
    const audio = cuts.map(
      ({ sound }, index) =>
        `[${index}:a]atrim=start=${seconds(sound.from)}:end=${seconds(sound.to)},` +
        `asetpts=PTS-STARTPTS${ramp(sound.level)}[a${index}]`,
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

  async *frames(path: string, width: number, colour: 'grey' | 'rgb'): AsyncIterable<Raster> {
    const source = await this.probe(path);
    const height = Math.max(2, Math.round((width * source.height) / source.width / 2) * 2);
    const depth = colour === 'grey' ? 1 : 3;
    const size = width * height * depth;

    const decoder = spawn(this.#options.ffmpeg, [
      '-v',
      'error',
      '-i',
      path,
      '-vf',
      `scale=${width}:${height}`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      colour === 'grey' ? 'gray' : 'rgb24',
      '-',
    ]);
    const ended = exited(decoder, `decoding ${path}`);

    try {
      let pending = Buffer.alloc(0);
      for await (const chunk of decoder.stdout) {
        pending = Buffer.concat([pending, Buffer.from(chunk)]);
        while (pending.length >= size) {
          const data = new Uint8Array(pending.subarray(0, size));
          pending = pending.subarray(size);
          yield { width, height, data };
        }
      }
    } finally {
      // A reader that stops early leaves the decoder blocked on a full pipe.
      if (decoder.exitCode === null) decoder.kill();
    }

    const failure = await ended;
    if (failure) throw failure;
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

  async encode(
    frames: AsyncIterable<Raster>,
    fps: number,
    sound: string,
    out: string,
  ): Promise<void> {
    const iterator = frames[Symbol.asyncIterator]();
    const opening = await iterator.next();
    if (opening.done) throw new Error('there is no frame to encode');

    const { width, height } = opening.value;
    const encoder = spawn(
      this.#options.ffmpeg,
      [
        '-hide_banner',
        '-y',
        '-v',
        'error',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-s',
        `${width}x${height}`,
        '-r',
        String(fps),
        '-i',
        '-',
        '-i',
        sound,
        '-map',
        '0:v',
        '-map',
        '1:a?',
        ...this.#encoding(),
        '-c:a',
        'copy',
        out,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );
    const ended = exited(encoder, `encoding ${out}`);
    // An encoder that dies breaks the pipe; its exit says why.
    encoder.stdin.on('error', () => {});

    let next: IteratorResult<Raster> = opening;
    while (!next.done) {
      const written = encoder.stdin.write(next.value.data);
      if (!written) await once(encoder.stdin, 'drain');
      next = await iterator.next();
    }
    encoder.stdin.end();

    const failure = await ended;
    if (failure) throw failure;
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
