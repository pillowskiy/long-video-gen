import { describe, expect, test } from 'vitest';

import { compileAnchors } from '#chunking/anchors.ts';
import type { Description } from '#film/description.ts';
import type { FilmEvent } from '#film/events.ts';
import { Film } from '#film/film.ts';
import { Refusal } from '#film/refusal.ts';
import { fromUsd } from '#money.ts';
import { testProfile } from '#testing/profile.ts';
import { draftFor } from '#testing/writer.ts';

import { IDEA, redraw, retake } from './changes.dsl.ts';

const profile = testProfile();
const draft = draftFor({
  idea: { ...IDEA, seconds: 3 },
  segment: 1,
  limits: { min: 0.5, max: 15 },
  least: 1,
});

const given = (...events: FilmEvent[]) => Film.replay(events, profile);
const described: FilmEvent[] = [
  { type: 'film-started', data: { idea: draft.idea, profile: 'test', budget: fromUsd(1) } },
  { type: 'drafted', data: { description: draft } },
];

// Every step of the drafted film made, as after a finished render.
const rendered: FilmEvent[] = compileAnchors(draft, profile).steps.map((step) => ({
  type: 'step-made',
  data: {
    key: step.key,
    attempt: 1,
    output: { kind: 'image', asset: { hash: step.key, mime: 'image/png', bytes: 1 } },
    cost: 0,
  },
}));

const refusal = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof Refusal) return error.kind;
  }
  return undefined;
};

const keysFor = (description: Description) => {
  const plan = compileAnchors(description, profile);
  return Object.fromEntries(
    plan.steps.map((step) => ['of' in step ? step.of : step.kind, step.key]),
  );
};

describe('revisions', () => {
  test('a revision quoted on an older version is refused as stale', () => {
    const film = given(...described);

    const kind = refusal(() => film.revise(draft, 1));

    expect(kind).toBe('stale');
  });

  test('a revision that leaves a segment without a keyframe is refused as invalid', () => {
    const film = given(...described);
    const broken = {
      ...draft,
      storyboard: { ...draft.storyboard, keyframes: draft.storyboard.keyframes.slice(1) },
    };

    const kind = refusal(() => film.revise(broken));

    expect(kind).toBe('invalid');
  });

  test('a retake makes again only its segment and the film', () => {
    const after = retake('s2')(draft);

    const revision = given(...described, ...rendered).revise(after);

    const keys = keysFor(after);
    expect(revision.affects).toEqual([keys.s2, keys.film]);
    expect(revision.quote.certain).toBe(fromUsd(0.05));
  });

  test('redrawing a keyframe makes it again with the segments on both sides', () => {
    const after = redraw('k1', 'the fox stops mid-river and looks back')(draft);

    const revision = given(...described, ...rendered).revise(after);

    const keys = keysFor(after);
    expect(revision.affects).toEqual([keys.k1, keys.s1, keys.s2, keys.film]);
  });

  test('editing a place draws again only the keyframes that show it', () => {
    const [first, ...rest] = draft.storyboard.keyframes;
    if (!first) throw new Error('the draft has keyframes');
    const before = {
      ...draft,
      storyboard: { ...draft.storyboard, keyframes: [{ ...first, shows: ['fox'] }, ...rest] },
    };
    const after = {
      ...before,
      bible: {
        ...before.bible,
        references: before.bible.references.map((reference) =>
          reference.id === 'river'
            ? { ...reference, description: 'a river under falling snow' }
            : reference,
        ),
      },
    };

    const keys = keysFor(before);
    const changed = keysFor(after);

    expect(changed.k0).toBe(keys.k0);
    expect(changed.k1).not.toBe(keys.k1);
    expect(changed.s1).not.toBe(keys.s1);
  });
});

describe('renders', () => {
  test('a render needs a description', () => {
    const [started] = described;
    if (!started) throw new Error('the history starts the film');
    const film = given(started);

    const kind = refusal(() => film.decide({ type: 'render', budget: fromUsd(1), until: 'film' }));

    expect(kind).toBe('not-described');
  });

  test('stopping a render halts it without asking for money', () => {
    const film = given(...described, {
      type: 'render-started',
      data: { budget: fromUsd(1), until: 'film' },
    });

    const events = film.stop();

    expect(events).toEqual([{ type: 'render-halted', data: { reason: 'stopped', needs: 0 } }]);
  });
});
