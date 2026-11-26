import type { Checked } from '#engine.ts';
import type { AnimateRequest, DrawRequest, StepKey, WriteRequest } from '#film/steps.ts';
import type { ImageModel, VideoModel, WriterModel } from '#models/models.ts';

/** An endpoint's input as fal takes it: plain JSON, shaped by the endpoint's OpenAPI schema. */
export type FalInput = Record<string, unknown>;

/** Where fal reads each input file from, by the key of the step that made it. */
export type FileUrls = Record<StepKey, string>;

/** What a completed request comes to: what it made, or why what it made cannot be used. */
export type Answer = Exclude<Checked, { outcome: 'running' }>;

type Card<Request> = {
  /** The fal endpoint id a request is POSTed to. */
  endpoint: string;
  /** The fal app whose queue serves a request's status and result, under `/requests/{id}`. */
  app: string;
  toInput(request: Request, files: FileUrls, seed: number): FalInput;
  /** Reads the endpoint's result; throws when it is not the shape the endpoint's schema promises. */
  read(result: unknown): Answer;
};

export type FalWriterModel = WriterModel & Card<WriteRequest>;
export type FalImageModel = ImageModel & Card<DrawRequest>;
export type FalVideoModel = VideoModel & Card<AnimateRequest>;
export type FalModel = FalWriterModel | FalImageModel | FalVideoModel;

export function urlOf(files: FileUrls, key: StepKey): string {
  const url = files[key];
  if (!url) throw new Error(`no file was given for input ${key}`);

  return url;
}
