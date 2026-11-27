import { madeAgain } from '#features/revisions/tail.ts';
import type {
  Check,
  Description,
  FilmBody,
  FilmView,
  Micros,
  Output,
  Part,
  PartStatus,
  Price,
  Run,
} from '#shared/api/contract.ts';
import { PURPOSES } from '#shared/money.ts';

import { foxPlateOutput, type Joined } from './evidence.ts';

// A small stand-in for the API's view of a film, enough to show every screen and state. It is not
// the model: prices are fixed per kind, and what a revision makes again is the screens' own reading
// of ADR-0012. Each segment opens on the last frame of the one before, so parts are made in order.

export type Fact = { status: PartStatus; reason?: string };

export type FixtureFilm = {
  id: string;
  title: string;
  world: 'fox' | 'boat' | 'market';
  description: Description | null;
  version: number;
  /** The description's version, as a revision names it: 0 before the draft, then 1 and up. */
  revision: number;
  run: Run;
  writer: Fact;
  /** The latest fact of each part by its id, and of the joined film as "film"; absent is derived. */
  facts: Record<string, Fact>;
  /** Spent beyond what the made parts cost, such as an unknown request resolved as charged. */
  extra: Micros;
  /** The joined film and its judgement, once made, from the seam study's evidence; or made up. */
  joined?: Joined | undefined;
};

const WRITER: Micros = 23_400;
const RETAKES = 0.33;
const FPS = 24;

const shapes = { '16:9': 'landscape', '9:16': 'portrait', '1:1': 'square' } as const;
const pictures = { '16:9': [1366, 768], '9:16': [432, 768], '1:1': [768, 768] } as const;

type Planned = {
  id: string;
  kind: Part['kind'];
  of?: string;
  inputs: string[];
  /** What making it pays for; nothing for a local step. */
  pays: Price;
  step: number;
};

const totalOf = (price: Price) => Object.values(price).reduce((sum, each) => sum + each, 0);
const priceOf = (planned: Planned) => totalOf(planned.pays);

function paysForAll(list: Planned[]): Price {
  const sum: Price = {};
  for (const { pays } of list) {
    for (const purpose of PURPOSES) {
      const amount = pays[purpose];
      if (amount !== undefined) sum[purpose] = (sum[purpose] ?? 0) + amount;
    }
  }
  return sum;
}

// Two seconds of the part before are shown as motion, priced like video.
const MOTION: Micros = 2 * 80_000;

const lastFrameOf = (segment: string) => `frame:${segment}`;

function planOf({ bible, storyboard }: Description, debug: boolean): Planned[] {
  const { opening, segments } = storyboard;
  return [
    ...bible.references.map((reference, step): Planned => ({
      id: reference.id,
      kind: 'reference',
      of: reference.id,
      inputs: [],
      pays: { pictures: 5_000 },
      step,
    })),
    {
      id: opening.id,
      kind: 'keyframe',
      of: opening.id,
      inputs: opening.shows,
      pays: { pictures: (opening.shows.length + 1) * 5_000 },
      step: 0,
    },
    ...segments.flatMap((segment, step): Planned[] => {
      const before = step === 0 ? opening.id : lastFrameOf(segments[step - 1]?.id ?? '');
      return [
        {
          id: segment.id,
          kind: 'segment',
          of: segment.id,
          inputs: [before, ...segment.shows],
          pays: {
            video: Math.round(segment.seconds * 80_000) + 31_360,
            ...(step > 0 ? { motion: MOTION } : {}),
          },
          step,
        },
        {
          id: lastFrameOf(segment.id),
          kind: 'frame',
          of: segment.id,
          inputs: [segment.id],
          pays: {},
          step: step + 1,
        },
      ];
    }),
    { id: 'film', kind: 'film', inputs: segments.map((each) => each.id), pays: {}, step: 0 },
    // The film's judgement, and its debug film when the profile makes one, are local steps after it.
    { id: 'judge', kind: 'judge', inputs: ['film'], pays: {}, step: 0 },
    ...(debug
      ? [{ id: 'debug', kind: 'debug' as const, inputs: ['film', 'judge'], pays: {}, step: 0 }]
      : []),
  ];
}

const judged = (value: number, limit: number): Check => ({ value, limit, ok: value <= limit });

function madeUpFilm(film: FixtureFilm, description: Description, shape: string): Joined {
  const frames = description.storyboard.segments.map((segment) => segment.seconds * FPS);
  const starts = frames.map((_, index) =>
    frames.slice(0, index).reduce((sum, each) => sum + each, 0),
  );
  const ids = description.storyboard.segments.map((segment) => segment.id);
  const [width, height] = pictures[description.idea.aspect];

  const total = frames.reduce((sum, each) => sum + each, 0);
  const joined: Joined['film'] = {
    kind: 'film',
    asset: { hash: `film.${film.world}.0.${shape}`, mime: 'video/mp4', bytes: 1 },
    probe: { width, height, fps: FPS, frames: total, sound: Math.round((total / FPS) * 1000) },
    starts,
    // A film a fixture render finishes has no frames of its own; it borrows a study film's sprite.
    thumbnails: foxPlateOutput.film.thumbnails,
  };

  const verdicts: Joined['verdicts'] = {
    kind: 'verdicts',
    measures: { hash: 'measures.none', mime: 'application/json', bytes: 1 },
    // Made-up verdicts that pass, but for the second part, which shows the newer measures failing:
    // its cadence halves, its bed of sound is lost, and the seam after it changes texture.
    seams: ids.slice(1).map((_, index) => {
      const texture = judged(index === 1 ? 6.2 : 1.4, 4.1);
      return {
        frame: starts[index + 1] ?? 0,
        ok: texture.ok,
        checks: {
          camera: judged(4, 10),
          subject: judged(9, 33),
          snap: judged(1, 1.4),
          pop: judged(1, 1.6),
          sound: judged(1, 15),
          level: judged(1, 4),
          texture,
          detail: judged(2, 10),
        },
      };
    }),
    parts: ids.map((_, index) => {
      const start = starts[index] ?? 0;
      const flagged = index === 1;
      return {
        start,
        end: start + (frames[index] ?? 0),
        skips: [],
        doubled: flagged ? [start + 31, start + 33, start + 35, start + 37] : [],
        swing: judged(20, 40),
        silence: judged(flagged ? 19.6 : 2.1, 8),
        ok: !flagged,
      };
    }),
  };
  return { film: joined, verdicts };
}

function outputOf(film: FixtureFilm, description: Description, planned: Planned): Output {
  const { aspect } = description.idea;
  const shape = shapes[aspect];
  const [width, height] = pictures[aspect];
  const asset = (name: string, mime: string) => ({ hash: name, mime, bytes: 1 });
  const seconds = description.storyboard.segments[planned.step]?.seconds ?? 5;

  switch (planned.kind) {
    case 'reference':
      return {
        kind: 'image',
        asset: asset(`ref.${film.world}.${planned.step}.${shape}`, 'image/png'),
      };
    case 'keyframe':
    case 'frame':
      return {
        kind: 'image',
        asset: asset(`pic.${film.world}.${planned.step}.${shape}`, 'image/png'),
      };
    case 'segment':
      return {
        kind: 'clip',
        asset: asset(`clip.${film.world}.${planned.step}.${shape}`, 'video/mp4'),
        probe: { width, height, fps: FPS, frames: seconds * FPS + 1, sound: seconds * 1000 },
      };
    default: {
      const joined = film.joined ?? madeUpFilm(film, description, shape);
      if (planned.kind === 'judge') return joined.verdicts;
      if (planned.kind === 'debug' && joined.debug) return joined.debug;
      return joined.film;
    }
  }
}

// The look is what every part continues from: the references and the opening frame.
const isLook = (planned: Planned) => planned.kind === 'reference' || planned.kind === 'keyframe';

const held = (status: PartStatus) =>
  status === 'sending' || status === 'submitted' || status === 'unknown';

/** The body the API would serve for the film as it stands. */
export function bodyOf(film: FixtureFilm): FilmBody {
  const { id, description, version, revision, run, writer, facts } = film;

  if (!description) {
    const part: Part = {
      key: `${id}-writer`,
      kind: 'writer',
      status: writer.status,
      ...(writer.reason ? { reason: writer.reason } : {}),
    };
    const view: FilmView = {
      version,
      revision,
      stage: 'drafting',
      run,
      spent: film.extra,
      reserved: held(writer.status) ? WRITER : 0,
      quote: {
        certain: writer.status === 'made' ? 0 : WRITER,
        retakes: 0,
        steps: [part.key],
        paysFor: writer.status === 'made' ? {} : { writer: WRITER },
      },
      look: { certain: 0, spent: 0 },
      parts: [part],
    };
    return { id, description, view };
  }

  const plan = planOf(description, film.joined?.debug !== undefined);
  const statuses = new Map<string, PartStatus>();
  for (const planned of plan) {
    const made = planned.inputs.every(
      (input) => statuses.get(input) === 'made' || facts[input]?.status === 'made',
    );
    // A clip's last frame, and the film's judgement and debug film, are made locally the moment
    // what they are made from is.
    const local = planned.kind === 'frame' || planned.kind === 'judge' || planned.kind === 'debug';
    const derived = local ? (made ? 'made' : 'waiting') : made ? 'ready' : 'waiting';
    statuses.set(planned.id, facts[planned.id]?.status ?? derived);
  }

  const parts = plan.map((planned): Part => {
    const status = statuses.get(planned.id) ?? 'waiting';
    const reason = facts[planned.id]?.reason;
    const take = description.takes[planned.of ?? ''] ?? 0;
    // The stand-in keeps no takes apart, so every take up to the selected one stands as made.
    const element =
      planned.kind === 'reference' || planned.kind === 'keyframe' || planned.kind === 'segment';
    const takes = Array.from({ length: status === 'made' ? take + 1 : take }, (_, each) => each);
    return {
      key: `${id}-${planned.id}-${take}`,
      kind: planned.kind,
      ...(planned.of ? { of: planned.of } : {}),
      ...(element ? { takes } : {}),
      status,
      ...(reason ? { reason } : {}),
      ...(status === 'made' ? { output: outputOf(film, description, planned) } : {}),
    };
  });

  const priced = plan.map((planned) => ({
    planned,
    status: statuses.get(planned.id) ?? 'waiting',
  }));
  const sum = (list: typeof priced) =>
    list.reduce((total, each) => total + priceOf(each.planned), 0);
  const missing = priced.filter(
    ({ planned, status }) =>
      priceOf(planned) > 0 && (status === 'waiting' || status === 'ready' || status === 'failed'),
  );

  const view: FilmView = {
    version,
    revision,
    stage: 'described',
    run,
    spent: WRITER + film.extra + sum(priced.filter((each) => each.status === 'made')),
    reserved: sum(priced.filter((each) => held(each.status))),
    quote: {
      certain: sum(missing),
      retakes: Math.round(sum(missing.filter((each) => each.planned.kind === 'segment')) * RETAKES),
      steps: missing.map(({ planned }) => `${id}-${planned.id}`),
      paysFor: paysForAll(missing.map(({ planned }) => planned)),
    },
    look: {
      certain: sum(missing.filter((each) => isLook(each.planned))),
      spent: sum(priced.filter((each) => isLook(each.planned) && each.status === 'made')),
    },
    parts,
  };
  return { id, description, view };
}

/** The film as a revision leaves it: what it makes again has no fact any more. */
export function revise(film: FixtureFilm, description: Description): FixtureFilm {
  const before = film.description;
  if (!before) return film;

  const again = new Set(madeAgain(before, description));
  const facts = Object.fromEntries(Object.entries(film.facts).filter(([id]) => !again.has(id)));
  const joined = again.has('film') ? undefined : film.joined;
  return {
    ...film,
    description,
    facts,
    joined,
    version: film.version + 1,
    revision: film.revision + 1,
  };
}

/** The ids of the parts a revision makes again, as step keys of the fixture's own making. */
export const affectedBy = (film: FixtureFilm, description: Description): string[] =>
  film.description
    ? madeAgain(film.description, description).map((id) => `${film.id}-${id}-new`)
    : [];
