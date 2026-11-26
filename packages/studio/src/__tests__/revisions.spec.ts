import { describe, expect, test } from 'vitest';

import { compileContinue } from '#chunking/continue.ts';
import type { Description } from '#film/description.ts';
import type { FilmEvent } from '#film/events.ts';
import { Film } from '#film/film.ts';
import { toRemakes } from '#film/remakes.ts';
import { isMade } from '#film/state.ts';
import { isPaid } from '#film/steps.ts';
import { fromUsd } from '#money.ts';
import { testProfile } from '#testing/profile.ts';
import { draftFor } from '#testing/writer.ts';

import { describeAgain, IDEA, redraw, retake, rewrite } from './changes.dsl.ts';

const profile = testProfile();

// A seeded generator, so a failing case is replayed from the seed in its name.
function generator(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
  const pick = <T>(values: readonly T[]): T => {
    const value = values[Math.floor(next() * values.length)];
    if (value === undefined) throw new Error('nothing to pick from');
    return value;
  };
  return { pick, id: () => `n${Math.floor(next() * 1e9)}` };
}

/** One edit a person might make, chosen at random from those the screens offer. */
function changeOf(description: Description, random: ReturnType<typeof generator>): Description {
  const { segments, opening } = description.storyboard;
  const segment = random.pick(segments);
  const reference = random.pick(description.bible.references);
  const parts = [...description.bible.references, opening, ...segments].map((part) => part.id);
  const part = random.pick(parts);
  const ids = description.bible.references.map((each) => each.id);

  const insert = (): Description => {
    const at = segments.indexOf(segment) + 1;
    const added = { ...segment, id: random.id() };
    const longer = [...segments.slice(0, at), added, ...segments.slice(at)];
    return { ...description, storyboard: { ...description.storyboard, segments: longer } };
  };
  const remove = (): Description => {
    const fewer = segments.filter((each) => each !== segment);
    const seconds = fewer.reduce((sum, each) => sum + each.seconds, 0);
    const tooShort = seconds < description.idea.seconds;
    if (tooShort) return insert();

    const takes = Object.fromEntries(
      Object.entries(description.takes).filter(([id]) => id !== segment.id),
    );
    return { ...description, storyboard: { ...description.storyboard, segments: fewer }, takes };
  };
  const earlier = (): Description => {
    const take = description.takes[part] ?? 0;
    return { ...description, takes: { ...description.takes, [part]: Math.max(0, take - 1) } };
  };

  return random.pick([
    () => retake(part)(description),
    earlier,
    () => rewrite(segment.id, { action: `${segment.action}, then stops` })(description),
    () => rewrite(segment.id, { shows: [random.pick(ids)] })(description),
    () =>
      rewrite(segment.id, { lines: [{ speaker: reference.id, text: 'Not yet.' }] })(description),
    () =>
      describeAgain(reference.id, { description: `${reference.description}, older` })(description),
    () => redraw(`${opening.description}, in mist`)(description),
    insert,
    remove,
    () => toRemakes(description, segment.id).inPlace,
    () => toRemakes(description, segment.id).withTail,
  ])();
}

/** A render on a provider that never fails: every step the film still needs is made. */
const rendered = (film: Film): FilmEvent[] =>
  film
    .plan()
    .steps.filter((step) => !isMade(film.state, step.key))
    .map((step) => ({
      type: 'step-made',
      data: {
        key: step.key,
        attempt: 1,
        output: { kind: 'image', asset: { hash: step.key, mime: 'image/png', bytes: 1 } },
        cost: 0,
      },
    }));

/** A film drafted, rendered, then revised and rendered again six times, at random from a seed. */
function revisedFilm(seed: number) {
  const random = generator(seed);
  const first = draftFor({
    idea: { ...IDEA, seconds: random.pick([2, 3, 4]) },
    segment: 1,
    limits: { min: 0.5, max: 15 },
    least: 1,
  });
  const history: FilmEvent[] = [
    { type: 'film-started', data: { idea: first.idea, profile: 'test', budget: fromUsd(1) } },
    { type: 'drafted', data: { description: first } },
  ];
  const film = () => Film.replay(history, profile);
  history.push(...rendered(film()));

  let description = first;
  const renders = [];
  for (let revisions = 0; revisions < 6; revisions += 1) {
    description = changeOf(description, random);
    const revision = film().revise(description);
    history.push(...revision.events);

    const made = rendered(film());
    history.push(...made);
    const keys = new Set(
      made.flatMap((event) => (event.type === 'step-made' ? [event.data.key] : [])),
    );
    const paid = film()
      .plan()
      .steps.filter((step) => isPaid(step) && keys.has(step.key));
    renders.push({ quoted: revision.quote.steps, paid: paid.map((step) => step.key) });
  }
  return { film: film(), description, renders };
}

describe('incremental equals from scratch', () => {
  test('after any revisions and renders a film has exactly what a fresh render of its description needs', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { film, description, renders } = revisedFilm(seed);

      const fresh = compileContinue(description, profile).steps.map((step) => step.key);
      const needs = film.plan().steps.map((step) => step.key);
      expect(needs, `seed ${seed}`).toEqual(fresh);
      expect(
        fresh.every((key) => isMade(film.state, key)),
        `seed ${seed}`,
      ).toBe(true);
      for (const { quoted, paid } of renders) {
        expect([...paid].sort(), `seed ${seed}: a render pays what its revision quoted`).toEqual(
          [...quoted].sort(),
        );
      }
    }
  });
});
