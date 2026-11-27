import { describe, expect, test } from 'vitest';

import type { FilmView, Part, PartStatus } from '#shared/api/contract.ts';

import { stepsOf } from '../steps.ts';

const part = (kind: Part['kind'], status: PartStatus): Part => ({ key: kind, kind, status });

const viewOf = (parts: Part[], look: FilmView['look'] = { certain: 0, spent: 0 }): FilmView => ({
  version: 3,
  revision: 1,
  stage: 'described',
  run: { kind: 'idle' },
  spent: 23_400,
  reserved: 0,
  quote: {
    certain: 4_300_000,
    retakes: 1_400_000,
    steps: [],
    paysFor: { video: 3_000_000, motion: 1_260_000, pictures: 40_000 },
  },
  look,
  parts,
});

describe('making a film in two steps', () => {
  test('the look comes first, and the film costs what is left beyond it', () => {
    const look = { certain: 40_000, spent: 0 };
    const steps = stepsOf(viewOf([part('reference', 'ready'), part('keyframe', 'waiting')], look));

    expect(steps).toMatchObject({ lookDrawn: false, lookPrice: 40_000, filmPrice: 4_260_000 });
    expect(steps.filmPaysFor).toMatchObject({ video: 3_000_000, motion: 1_260_000, pictures: 0 });
  });

  test('with the look skipped, the film draws it too and costs all that is left', () => {
    const look = { certain: 40_000, spent: 0 };
    const steps = stepsOf(viewOf([part('reference', 'ready')], look), true);

    expect(steps).toMatchObject({ filmPrice: 4_300_000 });
    expect(steps.filmPaysFor).toMatchObject({ pictures: 40_000 });
  });

  test('the look is drawn once every reference and the opening frame are made', () => {
    const drawn = viewOf([
      part('reference', 'made'),
      part('keyframe', 'made'),
      part('segment', 'ready'),
    ]);

    expect(stepsOf(drawn)).toMatchObject({ lookDrawn: true, filmMade: false });
    expect(
      stepsOf(viewOf([part('reference', 'made'), part('keyframe', 'sending')])).lookDrawn,
    ).toBe(false);
  });
});
