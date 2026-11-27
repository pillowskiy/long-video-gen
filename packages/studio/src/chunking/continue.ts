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
import type { Model, VideoModel } from '#models/models.ts';
import type { Profile } from '#models/profile.ts';

// Raised whenever the way clips are joined changes, so every film is joined again.
const SEAM_RULE = 5;
// Raised whenever the way a clip's last frame or tail is cut changes, so they are cut again.
const CUT_RULE = 1;
// Raised whenever the way a film is measured or judged changes, so every film is judged again.
const MEASURE_RULE = 2;
// Raised whenever the debug film's panel changes, so every debug film is drawn again.
const PANEL_RULE = 2;

const keyFor = (model: Model, request: unknown, take: number, inputs: StepKey[]) =>
  toStepKey({ model: { name: model.name, version: model.version }, request, take, inputs });

const cutKeyFor = (operation: 'frame' | 'tail' | 'sound', request: unknown, inputs: StepKey[]) =>
  toStepKey({ operation, version: CUT_RULE, request, inputs });

/**
 * Continue: the opening keyframe is drawn from the references it shows, the profile's opening
 * model opens the first segment on it, and its continuing model makes every later segment from
 * the one before: on its last frame, seeing its last seconds as motion when the profile shows it,
 * or extending those seconds. So each segment depends on all before it, unless a segment is
 * remade in place: the segment after it still continues the earlier take, and the remade take
 * ends on that take's last frame.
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
  const described = new Map(bible.references.map((reference) => [reference.id, reference]));
  const castOf = (ids: string[]) =>
    [...new Set(ids)].flatMap((id) => {
      const reference = described.get(id);
      return reference ? [{ name: reference.name, description: reference.description }] : [];
    });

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
  const repeats: number[] = [];
  // A clip's last frame, tail and sound are cut only when a request uses them.
  const use = (step: Step) => {
    const known = chain.some((each) => each.key === step.key);
    if (!known) chain.push(step);
    return step.key;
  };

  /** What the next segment may open on, be shown and hear: the end of the clip it continues. */
  type Ends = { frame: () => StepKey; motion: (model: VideoModel) => AnimateRequest['motion'] };
  const endsOf = (clip: PaidStep, of: string): Ends => ({
    frame: () => {
      const frame = { clip: clip.key };
      const key = cutKeyFor('frame', frame, [clip.key]);
      return use({ kind: 'frame', key, of, request: frame, inputs: [clip.key] });
    },
    motion: (model) => {
      const showsMotion = motion > 0 && model.continues.motion;
      if (!showsMotion) return undefined;

      const tail = { clip: clip.key, seconds: motion };
      const seen = use({
        kind: 'tail',
        key: cutKeyFor('tail', tail, [clip.key]),
        of,
        request: tail,
        inputs: [clip.key],
      });
      if (!model.continues.sound) return { clip: seen, seconds: motion };

      const heard = use({
        kind: 'sound',
        key: cutKeyFor('sound', tail, [clip.key]),
        of,
        request: tail,
        inputs: [clip.key],
      });
      return { clip: seen, seconds: motion, sound: heard };
    },
  });
  let before: Ends = { frame: () => keyframe.key, motion: () => undefined };

  for (const [index, segment] of storyboard.segments.entries()) {
    // The first segment opens on the keyframe; every later one continues the segment before it.
    const positional = index === 0 ? models.opening : models.segment;
    const animated = (model: VideoModel, taken: number, last?: StepKey): PaidStep => {
      const images = shown(segment.shows, model.references);
      const first = model.frames.first ? before.frame() : undefined;
      const moving = before.motion(model);
      // A model that sees no images keeps the cast only by its words, so it is told who is in the shot.
      const blind = model.references === 0;
      const request: AnimateRequest = {
        action: segment.action,
        camera: segment.camera,
        sound: segment.sound,
        lines: segment.lines.map((line) => ({ speaker: nameOf(line.speaker), text: line.text })),
        look: bible.look,
        seconds: segment.seconds,
        ...(first ? { first } : {}),
        ...(moving ? { motion: moving } : {}),
        ...(last ? { last } : {}),
        references: images,
        ...(blind ? { cast: castOf(segment.shows) } : {}),
        picture,
      };
      const inputs = [
        ...(first ? [first] : []),
        ...(moving ? [moving.clip] : []),
        ...(moving?.sound ? [moving.sound] : []),
        ...(last ? [last] : []),
        ...images.map((image) => image.image),
      ];
      return {
        kind: 'segment',
        key: keyFor(model, request, taken, inputs),
        of: segment.id,
        model: model.name,
        request,
        inputs,
      };
    };
    const kept = (clip: PaidStep, model: VideoModel) => {
      use(clip);
      clips.push(clip.key);
      repeats.push(index === 0 ? 0 : model.continues.repeats);
    };

    const selected = take(segment.id);
    const next = storyboard.segments[index + 1];
    const continued = next?.continues?.take ?? selected;
    const remadeInPlace = next !== undefined && continued !== selected;

    if (remadeInPlace) {
      // The next segment continues an earlier take, so the selected one ends on that take's last
      // frame, made by a model that can end on a frame: this segment's own, or the opening one.
      const earlier = animated(positional, continued);
      use(earlier);
      const ends = endsOf(earlier, segment.id);
      const remaker = positional.frames.last ? positional : models.opening;
      kept(animated(remaker, selected, ends.frame()), remaker);
      before = ends;
      continue;
    }

    const clip = animated(positional, selected);
    kept(clip, positional);
    before = endsOf(clip, segment.id);
  }

  const request: ComposeRequest = { clips, repeats, picture };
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
