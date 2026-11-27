import { describe, expect, test } from 'vitest';

import type { Aspect } from '#film/description.ts';
import type { AnimateRequest, DrawRequest, Picture } from '#film/steps.ts';
import { totalOf } from '#models/models.ts';
import { fromUsd } from '#money.ts';

import type { FalImageModel, FalVideoModel } from '../fal-model.ts';
import { sizeFor } from '../models/flux-2.ts';
import { flux2Flash } from '../models/flux-2-flash.ts';
import { flux2FlashEdit } from '../models/flux-2-flash-edit.ts';
import { h3MaxExtend, h3MaxTurboExtend } from '../models/h3-extend.ts';
import { h3ImageToVideo } from '../models/h3-image-to-video.ts';
import { h3MaxReferenceToVideo } from '../models/h3-max-reference-to-video.ts';
import { h3MaxTurboImageToVideo } from '../models/h3-max-turbo-image-to-video.ts';
import { problemsWith } from './openapi.ts';

const look = {
  style: 'hand-painted watercolour',
  mood: 'hushed, cold dawn',
  camera: 'slow and steady, at eye level',
};

const files = {
  k0: 'https://v3b.fal.media/files/b/k0.png',
  k1: 'https://v3b.fal.media/files/b/k1.png',
  tail: 'https://v3b.fal.media/files/b/tail.mp4',
  sound: 'https://v3b.fal.media/files/b/sound.wav',
  fox: 'https://v3b.fal.media/files/b/fox.png',
  river: 'https://v3b.fal.media/files/b/river.png',
  heron: 'https://v3b.fal.media/files/b/heron.png',
  pines: 'https://v3b.fal.media/files/b/pines.png',
};

const cast = [
  { name: 'Mira, a red fox', image: 'fox' },
  { name: 'the frozen river', image: 'river' },
  { name: 'a grey heron', image: 'heron' },
  { name: 'the pine forest', image: 'pines' },
];

const segment = (changes: Partial<AnimateRequest> = {}): AnimateRequest => ({
  action: 'Mira steps onto the ice and crosses toward the far bank.',
  camera: 'a slow push in',
  sound: 'wind over the ice, her paws on the snow',
  lines: [],
  look,
  seconds: 6,
  first: 'k0',
  references: [],
  picture: { aspect: '16:9', height: 768 },
  ...changes,
});

const drawing = (changes: Partial<DrawRequest> = {}): DrawRequest => ({
  subject: 'Mira stands at the edge of the frozen river, ears up, at first light.',
  look,
  references: [],
  picture: { aspect: '16:9', height: 768 },
  ...changes,
});

const SCHEMAS = new Map<string, string>([
  [h3ImageToVideo.name, 'h3-image-to-video'],
  [h3MaxReferenceToVideo.name, 'h3-max-reference-to-video'],
  [h3MaxTurboImageToVideo.name, 'h3-max-turbo-image-to-video'],
  [flux2Flash.name, 'flux-2-flash'],
  [flux2FlashEdit.name, 'flux-2-flash-edit'],
  [h3MaxExtend.name, 'h3-max-extend-video'],
  [h3MaxTurboExtend.name, 'h3-max-turbo-extend-video'],
]);

const problems = (model: FalVideoModel | FalImageModel, input: unknown) =>
  problemsWith(input, SCHEMAS.get(model.name) ?? model.name, model.endpoint);

const videos = [h3ImageToVideo, h3MaxReferenceToVideo, h3MaxTurboImageToVideo];
const images = [flux2Flash, flux2FlashEdit];
const pictures: Picture[] = (['16:9', '9:16', '1:1'] satisfies Aspect[]).flatMap((aspect) =>
  [480, 768].map((height) => ({ aspect, height })),
);

describe('what the video models send', () => {
  test.each(
    videos.flatMap((model) => pictures.map((picture) => [model.name, model, picture] as const)),
  )('%s sends what its endpoint takes, at every picture', (_name, model, picture) => {
    const seconds = Math.max(model.seconds.min, 5.5);
    const references = cast.slice(0, model.references);
    const motion = model.continues.motion ? { motion: { clip: 'tail', seconds: 2.5 } } : {};
    const request = segment({ seconds, picture, references, ...motion });
    const input = model.toInput(request, files, 3_141_592_653);

    expect(problems(model, input)).toEqual([]);
  });

  test.each(videos.map((model) => [model.name, model] as const))(
    '%s opens on the frame before it, with the seed, an explicit resolution and no prompt expansion',
    (_name, model) => {
      const input = model.toInput(segment({ picture: { aspect: '16:9', height: 480 } }), files, 7);

      expect(input).toMatchObject({
        image_url: files.k0,
        seed: 7,
        resolution: '480P',
        prompt_expansion_mode: 'disabled',
      });
      expect(input).not.toHaveProperty('end_image_url');
    },
  );

  test('official H3 is asked for whole seconds, never fewer than the segment lasts', () => {
    const input = h3ImageToVideo.toInput(segment({ seconds: 7.5 }), files, 1);

    expect(input).toMatchObject({ duration: 8, resolution: '768P' });
    expect(h3ImageToVideo.price(segment({ seconds: 7.5 }))).toEqual({ video: fromUsd(8 * 0.06) });
  });

  test('H3 Max names its references in the prompt in the order it is given them', () => {
    const input = h3MaxReferenceToVideo.toInput(
      segment({ references: cast.slice(0, 2) }),
      files,
      1,
    );

    expect(input).toMatchObject({ reference_image_urls: [files.fox, files.river] });
    expect(input.prompt).toMatch(/^Image 1 is Mira, a red fox\.\nImage 2 is the frozen river\./);
  });

  test('H3 Max sees the clip before as its motion and hears its sound, as Video 1 and Audio 1', () => {
    const request = segment({ motion: { clip: 'tail', seconds: 2.1, sound: 'sound' } });

    const input = h3MaxReferenceToVideo.toInput(request, files, 1);

    expect(input).toMatchObject({
      reference_video_urls: [files.tail],
      reference_audio_urls: [files.sound],
    });
    expect(input.prompt).toContain(
      'Video 1 is the moment just before this shot. Audio 1 is its sound.',
    );
    expect(problems(h3MaxReferenceToVideo, input)).toEqual([]);
  });

  test.each(videos.map((model) => [model.name, model] as const))(
    '%s ends a part remade in place on the frame the part after it opens on',
    (_name, model) => {
      const input = model.toInput(segment({ last: 'k1' }), files, 1);

      expect(input).toMatchObject({ image_url: files.k0, end_image_url: files.k1 });
      expect(problems(model, input)).toEqual([]);
    },
  );

  test('what is said comes last in the prompt, with no instruction beside a quote', () => {
    const lines = [{ speaker: 'Mira', text: 'Not yet.' }];

    const input = h3MaxReferenceToVideo.toInput(segment({ lines }), files, 1);

    const prompt = String(input.prompt);
    expect(prompt.split('\n').at(-1)).toBe(
      'Dialogue, the only words spoken: Mira says: "Not yet."',
    );
    expect(prompt.match(/"/g)).toHaveLength(2);
  });

  test('a part with no lines says so, and no instruction reads like speech', () => {
    const input = h3MaxReferenceToVideo.toInput(
      segment({ motion: { clip: 'tail', seconds: 2.1, sound: 'sound' } }),
      files,
      1,
    );

    const prompt = String(input.prompt);
    expect(prompt.split('\n').at(-1)).toBe('Dialogue: none; no one speaks.');
    expect(prompt).toContain('Video 1 is the moment just before this shot. Audio 1 is its sound.');
    expect(prompt).not.toMatch(/\b(go on|keep|continue)\b/i);
  });

  test('H3 Max charges reference tokens past the 4,096 a request includes, frame and motion counted', () => {
    const square = { aspect: '1:1', height: 768 } as const;
    const wide = { aspect: '16:9', height: 768 } as const;
    const low = { aspect: '16:9', height: 480 } as const;
    const references = cast.slice(0, 2);
    const motion = { clip: 'tail', seconds: 2 };
    const price = (changes: Partial<AnimateRequest>) =>
      h3MaxReferenceToVideo.price(segment({ seconds: 5, references, ...changes }));
    const total = (changes: Partial<AnimateRequest>) => totalOf(price(changes));

    // A square frame (576) and two square references (2 x 1,024) stay within the allowance.
    expect(total({ picture: square })).toBe(fromUsd(0.4));
    // A 16:9 frame (1,008) and two 16:9 references (2 x 1,824) are 560 tokens over.
    expect(total({ picture: wide })).toBe(fromUsd(0.4 + 560 * 0.00002));
    // An end frame adds another canvas.
    expect(total({ picture: wide, last: 'k1' })).toBe(fromUsd(0.4 + 1_568 * 0.00002));
    // Two seconds of motion add 12,096 tokens at 768p and 4,680 at 480p, by fal's table; the motion pays for them.
    expect(price({ picture: wide, motion })).toEqual({
      video: fromUsd(0.4 + 560 * 0.00002),
      motion: fromUsd(12_096 * 0.00002),
    });
    expect(total({ picture: low, motion })).toBe(fromUsd(0.25 + (8_718 - 4_096) * 0.00002));
    // Its sound adds about 80 tokens a second.
    expect(total({ picture: low, motion: { ...motion, sound: 'sound' } })).toBe(
      fromUsd(0.25 + (8_718 + 160 - 4_096) * 0.00002),
    );
  });

  test('H3 Max Turbo bills the seconds asked for at its standard rate', () => {
    expect(
      h3MaxTurboImageToVideo.price(
        segment({ seconds: 1, picture: { aspect: '16:9', height: 480 } }),
      ),
    ).toEqual({ video: fromUsd(0.025) });
    expect(h3MaxTurboImageToVideo.price(segment({ seconds: 10 }))).toEqual({ video: fromUsd(0.4) });
  });

  test('a finished clip is read as a file at its URL', () => {
    const read = h3MaxReferenceToVideo.read({
      video: { url: 'https://v3b.fal.media/files/b/clip.mp4' },
      seed: 1,
    });

    expect(read).toEqual({
      outcome: 'done',
      produced: {
        kind: 'file',
        source: { url: 'https://v3b.fal.media/files/b/clip.mp4' },
        mime: 'video/mp4',
      },
    });
  });
});

describe('what extend sends', () => {
  const extensions = [h3MaxExtend, h3MaxTurboExtend];
  // Extend opens on no frame: it is given only the clip before.
  const continuing = (picture: Picture): AnimateRequest => {
    const { action, camera, sound, lines, look, seconds, references } = segment();
    const motion = { clip: 'tail', seconds: 2.1 };
    return { action, camera, sound, lines, look, seconds, references, picture, motion };
  };

  test.each(
    extensions.flatMap((model) => pictures.map((picture) => [model.name, model, picture] as const)),
  )('%s extends the clip before as a continuation, at every picture', (_name, model, picture) => {
    const input = model.toInput(continuing(picture), files, 7);

    expect(problems(model, input)).toEqual([]);
    expect(input).toMatchObject({
      video_url: files.tail,
      output: 'continuation',
      aspect_ratio: 'auto',
      enable_prompt_expansion: false,
      duration: 6,
      seed: 7,
    });
    expect(input).not.toHaveProperty('image_url');
    expect(input.prompt).not.toContain('Video 1');
  });

  test('extend is told in words who is in the shot, right after the action, never as a line', () => {
    const cast = [
      { name: 'Mira', description: 'a young red fox with a white-tipped tail.' },
      { name: 'Old Oak', description: 'a lone oak on the far bank' },
    ];
    const input = h3MaxExtend.toInput(
      { ...continuing({ aspect: '16:9', height: 480 }), cast },
      files,
      7,
    );

    const [action, who] = String(input.prompt).split('\n');
    expect(action).toBe(segment().action);
    expect(who).toBe(
      'In the shot: Mira, a young red fox with a white-tipped tail; Old Oak, a lone oak on the far bank.',
    );
  });

  test('extend bills the seconds of new footage asked for, at its rate', () => {
    const low = continuing({ aspect: '16:9', height: 480 });
    const high = continuing({ aspect: '16:9', height: 768 });

    expect(h3MaxExtend.price(low)).toEqual({ video: fromUsd(6 * 0.05) });
    expect(h3MaxExtend.price(high)).toEqual({ video: fromUsd(6 * 0.08) });
    expect(h3MaxTurboExtend.price(low)).toEqual({ video: fromUsd(6 * 0.025) });
  });
});

describe('what the image models send', () => {
  test.each(
    images.flatMap((model) => pictures.map((picture) => [model.name, model, picture] as const)),
  )('%s sends what its endpoint takes, at every picture', (_name, model, picture) => {
    const references = cast.slice(0, model.references);
    const input = model.toInput(drawing({ picture, references }), files, 3_141_592_653);

    expect(problems(model, input)).toEqual([]);
    expect(input).toMatchObject({ seed: 3_141_592_653, enable_prompt_expansion: false });
  });

  test.each(pictures.map((picture) => [picture.aspect, picture.height, picture] as const))(
    'a %s picture %i px high is drawn within 512 to 2048 a side, in its shape',
    (_aspect, _height, picture) => {
      const { width, height } = sizeFor(picture);
      const ratio = picture.aspect === '1:1' ? 1 : picture.aspect === '16:9' ? 16 / 9 : 9 / 16;

      expect(Math.min(width, height)).toBe(Math.max(512, picture.height));
      expect(Math.max(width, height)).toBeLessThanOrEqual(2048);
      expect(width / height).toBeCloseTo(ratio, 1);
    },
  );

  test('a reference is drawn on its own, in the film’s style, without the mood and camera of its action', () => {
    const street = drawing({ subject: 'Old Town Street: wet cobblestones and shuttered shops' });

    const prompt = String(flux2Flash.toInput(street, files, 1).prompt);
    expect(prompt).toBe(
      'Old Town Street: wet cobblestones and shuttered shops. Pictured on its own.\nStyle: hand-painted watercolour',
    );
  });

  test('FLUX 2 Flash edit bills a megapixel for every image it is given and for the one it draws', () => {
    expect(flux2Flash.price(drawing())).toEqual({ pictures: fromUsd(0.005) });
    expect(flux2FlashEdit.price(drawing({ references: cast.slice(0, 2) }))).toEqual({
      pictures: fromUsd(0.015),
    });
  });

  test('a picture flagged by the safety checker comes back black, so it is refused', () => {
    const flagged = {
      images: [{ url: 'https://v3b.fal.media/files/b/black.png' }],
      has_nsfw_concepts: [true],
    };

    expect(flux2FlashEdit.read(flagged)).toMatchObject({ outcome: 'failed', kind: 'refused' });
  });
});

describe('the schema check', () => {
  test('it finds a wrong enum, a field out of range and a misspelled field', () => {
    const input = {
      prompt: 'a fox',
      prompt_expansion_mode: 'disabled',
      resolution: '720P',
      duration: 20,
      sead: 1,
    };

    expect(problems(h3MaxTurboImageToVideo, input)).toEqual([
      'input.resolution is "720P", not one of ["480P","768P","1080P"]',
      'input.duration is above 15',
      'input.sead is not a field of minimax/h3-max-turbo/image-to-video',
    ]);
  });
});
