import type { Description } from '#film/description.ts';
import { toStepKey } from '#film/keys.ts';
import type {
  AnimateRequest,
  ComposeRequest,
  DebugRequest,
  DebugStep,
  DrawRequest,
  FilmStep,
  JudgeRequest,
  JudgeStep,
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
// Raised whenever the way a film is measured or judged changes, so every film is judged again.
const MEASURE_RULE = 1;
// Raised whenever the debug film's panel changes, so every debug film is drawn again.
const PANEL_RULE = 1;

const keyFor = (model: Model, request: unknown, take: number, inputs: StepKey[]) =>
  toStepKey({ model: { name: model.name, version: model.version }, request, take, inputs });

const cutKeyFor = (operation: 'frame' | 'tail' | 'sound', request: unknown, inputs: StepKey[]) =>
  toStepKey({ operation, version: CUT_RULE, request, inputs });

/**
 * Continue: the opening keyframe is drawn from the references it shows, the first segment opens
 * on it, and every later segment opens on the last frame of the one before, seeing its last
 * seconds as motion when the profile shows it. So each segment depends on all before it, unless
 * a segment is remade in place: the segment after it still continues the earlier take, and the
 * remade take ends on that take's last frame.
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
    const animated = (taken: number, last?: StepKey): PaidStep => {
      const request: AnimateRequest = {
        action: segment.action,
        camera: segment.camera,
        sound: segment.sound,
        lines: segment.lines.map((line) => ({ speaker: nameOf(line.speaker), text: line.text })),
        look: bible.look,
        seconds: segment.seconds,
        first,
        ...(before ? { motion: before } : {}),
        ...(last ? { last } : {}),
        references: images,
        picture,
      };
      const inputs = [
        first,
        ...(before ? [before.clip] : []),
        ...(before?.sound ? [before.sound] : []),
        ...(last ? [last] : []),
        ...images.map((image) => image.image),
      ];
      return {
        kind: 'segment',
        key: keyFor(models.segment, request, taken, inputs),
        of: segment.id,
        model: models.segment.name,
        request,
        inputs,
      };
    };
    // What the next segment opens on and is shown as motion: the end of the take it continues.
    const cut = (clip: PaidStep) => {
      const frame = { clip: clip.key };
      const opening = cutKeyFor('frame', frame, [clip.key]);
      chain.push({
        kind: 'frame',
        key: opening,
        of: segment.id,
        request: frame,
        inputs: [clip.key],
      });

      const showsMotion = motion > 0;
      if (!showsMotion) return { opening, motion: undefined };

      const tail = { clip: clip.key, seconds: motion };
      const key = cutKeyFor('tail', tail, [clip.key]);
      chain.push({ kind: 'tail', key, of: segment.id, request: tail, inputs: [clip.key] });

      const heard = models.segment.continues.sound;
      if (!heard) return { opening, motion: { clip: key, seconds: motion } };

      const sound = cutKeyFor('sound', tail, [clip.key]);
      chain.push({ kind: 'sound', key: sound, of: segment.id, request: tail, inputs: [clip.key] });
      return { opening, motion: { clip: key, seconds: motion, sound } };
    };

    const selected = take(segment.id);
    const next = storyboard.segments[index + 1];
    const continued = next?.continues?.take ?? selected;
    const remadeInPlace = next !== undefined && continued !== selected;

    if (remadeInPlace) {
      // The next segment continues an earlier take, so the selected one ends on that take's last frame.
      const earlier = animated(continued);
      chain.push(earlier);
      const ends = cut(earlier);
      const clip = animated(selected, ends.opening);
      chain.push(clip);
      clips.push(clip.key);
      first = ends.opening;
      before = ends.motion;
      continue;
    }

    const clip = animated(selected);
    chain.push(clip);
    clips.push(clip.key);
    if (!next) break;

    const ends = cut(clip);
    first = ends.opening;
    before = ends.motion;
  }

  const request: ComposeRequest = { clips, repeats: models.segment.continues.repeats, picture };
  const film: FilmStep = {
    kind: 'film',
    key: toStepKey({ compose: 'continue', seams: SEAM_RULE, request, inputs: clips }),
    request,
    inputs: clips,
  };

  // The film is judged by the profile's thresholds, so new thresholds judge it again without joining it.
  const judging: JudgeRequest = {
    film: film.key,
    rule: MEASURE_RULE,
    thresholds: profile.thresholds,
  };
  const judge: JudgeStep = {
    kind: 'judge',
    key: toStepKey({ operation: 'judge', request: judging, inputs: [film.key] }),
    request: judging,
    inputs: [film.key],
  };

  const debugged = (width: number): DebugStep => {
    const request: DebugRequest = { film: film.key, judge: judge.key, rule: PANEL_RULE, width };
    const inputs = [film.key, judge.key];
    return {
      kind: 'debug',
      key: toStepKey({ operation: 'debug', request, inputs }),
      request,
      inputs,
    };
  };
  const debug = profile.debug ? [debugged(profile.debug.width)] : [];

  const drawn = [...references.values()].map((reference) => reference.step);
  return { steps: [...drawn, keyframe, ...chain, film, judge, ...debug] };
}
