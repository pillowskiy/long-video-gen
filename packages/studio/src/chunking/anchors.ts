import type { Description, Keyframe } from '#film/description.ts';
import { toStepKey } from '#film/keys.ts';
import type {
  AnimateRequest,
  DrawRequest,
  FilmStep,
  PaidStep,
  Picture,
  Plan,
  ReferenceImage,
  StepKey,
} from '#film/steps.ts';
import type { Model } from '#models/models.ts';
import type { Profile } from '#models/profile.ts';

// Raised whenever the way anchors clips are joined changes, so every film is joined again.
const SEAM_RULE = 2;

const keyFor = (model: Model, request: unknown, take: number, inputs: StepKey[]) =>
  toStepKey({ model: { name: model.name, version: model.version }, request, take, inputs });

/**
 * Anchors: every keyframe is drawn from the references it shows, and each segment is animated
 * from the keyframe before it to the keyframe after it, so segments never depend on each other.
 */
export function compileAnchors(description: Description, profile: Profile): Plan {
  const { bible, storyboard, takes, idea } = description;
  const { models } = profile;
  const picture: Picture = { aspect: idea.aspect, height: profile.height };
  const take = (id: string) => takes[id] ?? 0;

  const references = new Map(
    bible.references.map((reference) => {
      const request: DrawRequest = {
        subject: `${reference.name}: ${reference.description}`,
        look: bible.look,
        references: [],
        picture,
      };
      const step: PaidStep = {
        kind: 'reference',
        key: keyFor(models.reference, request, take(reference.id), []),
        of: reference.id,
        model: models.reference.name,
        request,
        inputs: [],
      };
      return [reference.id, { name: reference.name, step }];
    }),
  );

  const shown = (ids: string[], limit: number): ReferenceImage[] =>
    [...new Set(ids)]
      .flatMap((id) => {
        const drawn = references.get(id);
        return drawn ? [{ name: drawn.name, image: drawn.step.key }] : [];
      })
      .slice(0, limit);

  const keyframes = storyboard.keyframes.map((keyframe) => {
    const images = shown(keyframe.shows, models.keyframe.references);
    const request: DrawRequest = {
      subject: keyframe.description,
      look: bible.look,
      references: images,
      picture,
    };
    const inputs = images.map((image) => image.image);
    const step: PaidStep = {
      kind: 'keyframe',
      key: keyFor(models.keyframe, request, take(keyframe.id), inputs),
      of: keyframe.id,
      model: models.keyframe.name,
      request,
      inputs,
    };
    return { keyframe, step };
  });

  const around = (index: number): [Keyframe, StepKey, Keyframe, StepKey] => {
    const before = keyframes[index];
    const after = keyframes[index + 1];
    if (!before || !after) throw new Error(`segment ${index} has no keyframe on each side`);

    return [before.keyframe, before.step.key, after.keyframe, after.step.key];
  };

  const segments = storyboard.segments.map((segment, index): PaidStep => {
    const [before, first, after, last] = around(index);
    const images = shown([...before.shows, ...after.shows], models.segment.references);
    const request: AnimateRequest = {
      action: segment.action,
      camera: segment.camera,
      look: bible.look,
      seconds: segment.seconds,
      first,
      last,
      references: images,
      picture,
    };
    const inputs = [first, last, ...images.map((image) => image.image)];
    return {
      kind: 'segment',
      key: keyFor(models.segment, request, take(segment.id), inputs),
      of: segment.id,
      model: models.segment.name,
      request,
      inputs,
    };
  });

  const clips = segments.map((step) => step.key);
  const film: FilmStep = {
    kind: 'film',
    key: toStepKey({
      compose: 'anchors',
      seams: SEAM_RULE,
      request: { clips, picture },
      inputs: clips,
    }),
    request: { clips, picture },
    inputs: clips,
  };

  const drawn = [...references.values()].map((reference) => reference.step);
  return { steps: [...drawn, ...keyframes.map((keyframe) => keyframe.step), ...segments, film] };
}
