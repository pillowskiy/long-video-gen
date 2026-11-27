import { toSequence } from '#features/description/sequence.ts';
import type { Description, Part } from '#shared/api/contract.ts';

/** The picture that stands for a part: a drawing, or a moment of a clip, both by their hash. */
export type Still = { kind: 'image'; hash: string } | { kind: 'clip'; hash: string };

/** A part as the screens show it: its label, its words, and the picture that stands for it. */
export type Tile = {
  id: string;
  kind: 'reference' | 'keyframe' | 'segment';
  label: string;
  caption: string;
  /** Nothing for a part only the draft has. */
  part: Part | undefined;
  /** Its own drawing; for a segment, the frame it opens on, which it continues from. */
  poster: string | undefined;
  clip: string | undefined;
  /**
   * What stands for it: its drawing, or the frame a segment opens on; for a segment made with
   * nothing to open on, as an extend profile makes it, a moment of its own clip; else nothing yet.
   */
  still: Still | undefined;
};

const stillOf = (poster: string | undefined, clip?: string): Still | undefined => {
  if (poster) return { kind: 'image', hash: poster };
  return clip ? { kind: 'clip', hash: clip } : undefined;
};

export type Strip = { references: Tile[]; sequence: Tile[]; film: Part | undefined };

const imageOf = (part: Part | undefined) =>
  part?.output?.kind === 'image' ? part.output.asset.hash : undefined;

const describedKinds = new Set<Part['kind']>(['reference', 'keyframe', 'segment']);

/** The parts in the order the person reads them: the cast, then K0 S1 S2 ... SN. */
export function stripOf(parts: Part[], description: Description): Strip {
  const byElement = new Map(
    parts.flatMap((part) => (part.of && describedKinds.has(part.kind) ? [[part.of, part]] : [])),
  );
  // A continuing segment opens on the last frame of the one before it, a local step of its own.
  const lastFrames = new Map(
    parts.flatMap((part) => (part.of && part.kind === 'frame' ? [[part.of, imageOf(part)]] : [])),
  );
  const { opening, segments } = description.storyboard;

  const references = description.bible.references.map((reference): Tile => ({
    id: reference.id,
    kind: 'reference',
    label: reference.name,
    caption: reference.description,
    part: byElement.get(reference.id),
    poster: imageOf(byElement.get(reference.id)),
    clip: undefined,
    still: stillOf(imageOf(byElement.get(reference.id))),
  }));

  const sequence = toSequence(description).map((beat): Tile => {
    if (beat.kind === 'keyframe') {
      const part = byElement.get(opening.id);
      return {
        id: opening.id,
        kind: 'keyframe',
        label: beat.label,
        caption: opening.description,
        part,
        poster: imageOf(part),
        clip: undefined,
        still: stillOf(imageOf(part)),
      };
    }

    const { id, action } = beat.segment;
    const part = byElement.get(id);
    const before = beat.index === 0 ? undefined : segments[beat.index - 1]?.id;
    const poster = before ? lastFrames.get(before) : imageOf(byElement.get(opening.id));
    const clip = part?.output?.kind === 'clip' ? part.output.asset.hash : undefined;
    const still = stillOf(poster, clip);
    return { id, kind: 'segment', label: beat.label, caption: action, part, poster, clip, still };
  });

  return { references, sequence, film: parts.find((part) => part.kind === 'film') };
}
