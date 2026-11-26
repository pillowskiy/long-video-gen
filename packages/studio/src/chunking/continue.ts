import type { Description } from '#film/description.ts';
import { toStepKey } from '#film/keys.ts';
import type {
  AnimateRequest,
  ComposeRequest,
  DrawRequest,
  FilmStep,
  PaidStep,
  Picture,
  Plan,
  ReferenceImage,
  Step,
  StepKey,
} from '#film/steps.ts';
import type { Model } from '#models/models.ts';
import type { Profile } from '#models/profile.ts';

// Raised whenever the way clips are joined changes, so every film is joined again.
const SEAM_RULE = 3;
// Raised whenever the way a clip's last frame or tail is cut changes, so they are cut again.
const CUT_RULE = 1;

const keyFor = (model: Model, request: unknown, take: number, inputs: StepKey[]) =>
  toStepKey({ model: { name: model.name, version: model.version }, request, take, inputs });

const cutKeyFor = (operation: 'frame' | 'tail', request: unknown, inputs: StepKey[]) =>
  toStepKey({ operation, version: CUT_RULE, request, inputs });

/**
 * Continue: the opening keyframe is drawn from the references it shows, the first segment opens
 * on it, and every later segment opens on the last frame of the one before, seeing its last
 * seconds as motion when the profile shows it. So each segment depends on all before it.
 */
export function compileContinue(description: Description, profile: Profile): Plan {
  const { bible, storyboard, takes, idea } = description;
  const { models, motion } = profile;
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
  const nameOf = (id: string) => references.get(id)?.name ?? id;

  const { opening } = storyboard;
  const openingImages = shown(opening.shows, models.keyframe.references);
  const openingRequest: DrawRequest = {
    subject: opening.description,
    look: bible.look,
    references: openingImages,
    picture,
  };
  const openingInputs = openingImages.map((image) => image.image);
  const keyframe: PaidStep = {
    kind: 'keyframe',
    key: keyFor(models.keyframe, openingRequest, take(opening.id), openingInputs),
    of: opening.id,
    model: models.keyframe.name,
    request: openingRequest,
    inputs: openingInputs,
  };

  const chain: Step[] = [];
  const clips: StepKey[] = [];
  let first = keyframe.key;
  let before: AnimateRequest['motion'];

  for (const [index, segment] of storyboard.segments.entries()) {
    const images = shown(segment.shows, models.segment.references);
    const request: AnimateRequest = {
      action: segment.action,
      camera: segment.camera,
      sound: segment.sound,
      lines: segment.lines.map((line) => ({ speaker: nameOf(line.speaker), text: line.text })),
      look: bible.look,
      seconds: segment.seconds,
      first,
      ...(before ? { motion: before } : {}),
      references: images,
      picture,
    };
    const inputs = [first, ...(before ? [before.clip] : []), ...images.map((image) => image.image)];
    const clip: PaidStep = {
      kind: 'segment',
      key: keyFor(models.segment, request, take(segment.id), inputs),
      of: segment.id,
      model: models.segment.name,
      request,
      inputs,
    };
    chain.push(clip);
    clips.push(clip.key);

    const continued = index < storyboard.segments.length - 1;
    if (!continued) break;

    const frame = { clip: clip.key };
    first = cutKeyFor('frame', frame, [clip.key]);
    chain.push({ kind: 'frame', key: first, of: segment.id, request: frame, inputs: [clip.key] });

    const showsMotion = motion > 0;
    if (!showsMotion) continue;

    const tail = { clip: clip.key, seconds: motion };
    const key = cutKeyFor('tail', tail, [clip.key]);
    chain.push({ kind: 'tail', key, of: segment.id, request: tail, inputs: [clip.key] });
    before = { clip: key, seconds: motion };
  }

  const request: ComposeRequest = { clips, repeats: models.segment.continues.repeats, picture };
  const film: FilmStep = {
    kind: 'film',
    key: toStepKey({ compose: 'continue', seams: SEAM_RULE, request, inputs: clips }),
    request,
    inputs: clips,
  };

  const drawn = [...references.values()].map((reference) => reference.step);
  return { steps: [...drawn, keyframe, ...chain, film] };
}
