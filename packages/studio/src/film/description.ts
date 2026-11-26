import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const words = z.string().trim().min(1);

export const aspectSchema = z.enum(['16:9', '9:16', '1:1']);

export const ideaSchema = z.object({
  text: words,
  seconds: z.number().int().positive(),
  aspect: aspectSchema,
});

export const lookSchema = z.object({ style: words, mood: words, camera: words });

export const referenceSchema = z.object({ id, name: words, description: words });

export const keyframeSchema = z.object({ id, description: words, shows: z.array(id) });

export const lineSchema = z.object({ speaker: id, text: words });

export const segmentSchema = z.object({
  id,
  action: words,
  camera: words,
  sound: words,
  lines: z.array(lineSchema),
  shows: z.array(id),
  seconds: z.number().positive(),
  /** The take of the segment before that this one continues; absent, the selected take. */
  continues: z.object({ take: z.number().int().nonnegative() }).optional(),
});

/** A description's shape alone; `describe` adds the storyboard's rules and a profile's limits. */
export const descriptionSchema = z.object({
  idea: ideaSchema,
  bible: z.object({ look: lookSchema, references: z.array(referenceSchema).min(1) }),
  storyboard: z.object({ opening: keyframeSchema, segments: z.array(segmentSchema).min(1) }),
  takes: z.record(id, z.number().int().nonnegative()),
});

/** What the writer drafts: the bible and the storyboard, as a first draft continues no earlier take. */
export const draftSchema = z.object({
  bible: descriptionSchema.shape.bible,
  storyboard: z.object({
    opening: keyframeSchema,
    segments: z.array(segmentSchema.omit({ continues: true })).min(1),
  }),
});

export type Aspect = z.infer<typeof aspectSchema>;
export type Idea = z.infer<typeof ideaSchema>;
export type Look = z.infer<typeof lookSchema>;
export type Reference = z.infer<typeof referenceSchema>;
export type Keyframe = z.infer<typeof keyframeSchema>;
export type Line = z.infer<typeof lineSchema>;
export type Segment = z.infer<typeof segmentSchema>;
/** What the person describes and edits: the bible, the storyboard and the selected takes. */
export type Description = z.infer<typeof descriptionSchema>;

/** What a profile's models allow: the shortest film, and how long one segment may be. */
export type Limits = { least: number; segment: { min: number; max: number } };

/**
 * The schema a description from outside is read with, the writer's or the person's. Beyond its
 * shape it holds the storyboard's rules, so one parse says everything that is wrong with it.
 */
export function describe(limits: Limits) {
  return descriptionSchema.superRefine(({ idea, bible, storyboard, takes }, context) => {
    const { opening, segments } = storyboard;
    const issue = (path: (string | number)[], message: string) =>
      context.addIssue({ code: 'custom', path, message });

    const ids = [...bible.references, opening, ...segments].map((element) => element.id);
    for (const repeated of new Set(ids.filter((each, index) => ids.indexOf(each) !== index))) {
      issue(['storyboard'], `the id ${repeated} is used twice`);
    }

    const references = new Set(bible.references.map((reference) => reference.id));
    for (const unknown of opening.shows.filter((shown) => !references.has(shown))) {
      issue(
        ['storyboard', 'opening', 'shows'],
        `keyframe ${opening.id} shows ${unknown}, which the bible does not have`,
      );
    }
    const [opener] = segments;
    if (opener?.continues) {
      issue(
        ['storyboard', 'segments', 0, 'continues'],
        `segment ${opener.id} opens on the keyframe, so it continues no segment`,
      );
    }
    segments.forEach((segment, index) => {
      for (const unknown of segment.shows.filter((shown) => !references.has(shown))) {
        issue(
          ['storyboard', 'segments', index, 'shows'],
          `segment ${segment.id} shows ${unknown}, which the bible does not have`,
        );
      }
      segment.lines.forEach((line, at) => {
        const known = references.has(line.speaker);
        if (!known) {
          issue(
            ['storyboard', 'segments', index, 'lines', at, 'speaker'],
            `segment ${segment.id} has ${line.speaker} speak, whom the bible does not have`,
          );
        }
      });
    });

    const known = new Set(ids);
    for (const unknown of Object.keys(takes).filter((taken) => !known.has(taken))) {
      issue(['takes', unknown], `there is no ${unknown} to take`);
    }

    const seconds = segments.reduce((sum, segment) => sum + segment.seconds, 0);
    const least = Math.max(limits.least, idea.seconds);
    if (seconds < least) {
      issue(
        ['storyboard', 'segments'],
        `the segments last ${seconds} s, the film needs at least ${least} s`,
      );
    }

    const { min, max } = limits.segment;
    segments.forEach((segment, index) => {
      const fits = segment.seconds >= min && segment.seconds <= max;
      if (!fits) {
        issue(
          ['storyboard', 'segments', index, 'seconds'],
          `segment ${segment.id} lasts ${segment.seconds} s, the model makes ${min} to ${max} s`,
        );
      }
    });
  });
}
