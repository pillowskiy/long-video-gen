import { describe, expect, test } from 'vitest';

import { compileContinue } from '#chunking/continue.ts';
import { compileDraft } from '#chunking/draft.ts';
import type { Description } from '#film/description.ts';
import type { FailureKind, FilmEvent } from '#film/events.ts';
import { Film } from '#film/film.ts';
import { priceStep, quoteSecond } from '#film/quote.ts';
import { Refusal } from '#film/refusal.ts';
import { toRemakes } from '#film/remakes.ts';
import { isMade } from '#film/state.ts';
import { type AnimateRequest, isPaid, type PaidStep, type Step } from '#film/steps.ts';
import { totalOf } from '#models/models.ts';
import { checkProfile } from '#models/profile.ts';
import { thresholdDefaults } from '#models/thresholds.ts';
import { fromUsd } from '#money.ts';
import { defaults } from '#options.ts';
import { testExtend, testProfile } from '#testing/profile.ts';
import { draftFor } from '#testing/writer.ts';

import { describeAgain, IDEA, redraw, retake, rewrite } from './changes.dsl.ts';

const profile = testProfile();
// Three segments of a second: s1, s2 and s3.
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

const made = (key: string): FilmEvent => ({
  type: 'step-made',
  data: {
    key,
    attempt: 1,
    output: { kind: 'image', asset: { hash: key, mime: 'image/png', bytes: 1 } },
    cost: 0,
  },
});

const plan = compileContinue(draft, profile).steps;
// Every step of the drafted film made, as after a finished render.
const rendered: FilmEvent[] = plan.map((step) => made(step.key));

const refusedBy = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof Refusal) return error;
  }
  return undefined;
};
const refusal = (run: () => unknown) => refusedBy(run)?.kind;

const nameOf = (step: Step) => `${step.kind}${'of' in step ? `:${step.of}` : ''}`;
const named = (description: Description, keys: string[]) => {
  const names = new Map(compileContinue(description, profile).steps.map((s) => [s.key, nameOf(s)]));
  return keys.map((key) => names.get(key));
};

describe('revisions', () => {
  test('a line spoken by someone the bible lacks is refused as invalid', () => {
    const film = given(...described);
    const broken = rewrite('s2', { lines: [{ speaker: 'heron', text: 'Who goes there?' }] })(draft);

    const kind = refusal(() => film.revise(broken));

    expect(kind).toBe('invalid');
  });

  test('a quote says what its money pays for, and a second of film is priced before the draft as its plan would be', () => {
    const { segment } = profile.models;
    const shown = {
      ...segment,
      price: (request: AnimateRequest) => ({
        ...segment.price(request),
        ...(request.motion ? { motion: fromUsd(0.02) } : {}),
      }),
    };
    const priced = testProfile({ models: { ...profile.models, opening: shown, segment: shown } });

    const quote = Film.replay(described, priced).quote();

    expect(quote.paysFor).toEqual({
      pictures: fromUsd(3 * 0.01),
      video: fromUsd(3 * 0.05),
      motion: fromUsd(2 * 0.02),
    });
    expect(quote.certain).toBe(totalOf(quote.paysFor));
    expect(quoteSecond(priced)).toBe(fromUsd(0.05 + 0.02));
  });

  test('a part remade in place makes again only itself, the film and its judgement', () => {
    const after = toRemakes(draft, 's2').inPlace;

    const revision = given(...described, ...rendered).revise(after);

    expect(named(after, revision.affects)).toEqual(['segment:s2', 'film', 'judge']);
    expect(revision.quote.certain).toBe(fromUsd(0.05));
  });

  test('a part remade in place ends on the frame the part after it opens on', () => {
    const after = toRemakes(draft, 's2').inPlace;

    const steps = compileContinue(after, profile).steps;

    const [earlier, remade] = steps.filter((step) => step.kind === 'segment' && step.of === 's2');
    const s3 = steps.find((step) => step.kind === 'segment' && step.of === 's3');
    const frame = steps.find(
      (step) => step.kind === 'frame' && step.inputs.includes(earlier?.key ?? ''),
    );
    expect(remade?.kind === 'segment' && remade.request.last).toBe(frame?.key);
    expect(s3?.kind === 'segment' && s3.request.first).toBe(frame?.key);
  });

  test('a part remade with its tail makes again itself and every part after it', () => {
    const after = toRemakes(draft, 's2').withTail;

    const revision = given(...described, ...rendered).revise(after);

    expect(named(after, revision.affects)).toEqual([
      'segment:s2',
      'frame:s2',
      'tail:s2',
      'sound:s2',
      'segment:s3',
      'film',
      'judge',
    ]);
    expect(revision.quote.certain).toBe(fromUsd(2 * 0.05));
  });

  test('redrawing the opening keyframe makes it again with every segment', () => {
    const after = redraw('the fox stops at the edge and looks back')(draft);

    const revision = given(...described, ...rendered).revise(after);

    expect(named(after, revision.affects)).toEqual([
      'keyframe:k0',
      'segment:s1',
      'frame:s1',
      'tail:s1',
      'sound:s1',
      'segment:s2',
      'frame:s2',
      'tail:s2',
      'sound:s2',
      'segment:s3',
      'film',
      'judge',
    ]);
  });

  test('editing a place draws it again and makes again from the first segment that shows it', () => {
    const before = rewrite('s1', { shows: ['fox'] })({
      ...draft,
      storyboard: { ...draft.storyboard, opening: { ...draft.storyboard.opening, shows: ['fox'] } },
    });
    const after = describeAgain('river', { description: 'a river under falling snow' })(before);
    const history: FilmEvent[] = [
      ...described.slice(0, 1),
      { type: 'drafted', data: { description: before } },
      ...compileContinue(before, profile).steps.map((step) => made(step.key)),
    ];

    const revision = given(...history).revise(after);

    expect(named(after, revision.affects)).toEqual([
      'reference:river',
      'segment:s2',
      'frame:s2',
      'tail:s2',
      'sound:s2',
      'segment:s3',
      'film',
      'judge',
    ]);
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

const NOW = Date.parse('2026-11-25T10:00:00Z');
const AT = new Date(NOW).toISOString();
const paid = plan.filter(isPaid);
const s1 = paid.find((step) => step.kind === 'segment');
const join = plan.find((step) => step.kind === 'film');
if (!s1 || !join) throw new Error('the draft has segments and a film');

const renderStarted: FilmEvent = {
  type: 'render-started',
  data: { budget: fromUsd(1), until: 'film' },
};
const renderEnded: FilmEvent = { type: 'render-ended', data: { outcome: 'blocked' } };
const sending = (step: PaidStep, attempt: number): FilmEvent => ({
  type: 'step-sending',
  data: { step, attempt, reserved: priceStep(step, profile), at: AT },
});
const tries = (step: PaidStep, count: number, kind: FailureKind): FilmEvent[] =>
  Array.from({ length: count }, (_, index): FilmEvent[] => [
    sending(step, index + 1),
    {
      type: 'step-failed',
      data: { key: step.key, attempt: index + 1, kind, reason: 'a 503', cost: 0, at: AT },
    },
  ]).flat();
const pictures = paid
  .filter((step) => step.kind === 'reference' || step.kind === 'keyframe')
  .map((step) => made(step.key));

const then = (film: Film, ...events: FilmEvent[]) =>
  events.reduce((each, event) => each.apply(event), film).next(NOW, defaults);
const sent = (film: Film, ...events: FilmEvent[]) =>
  then(film, ...events).events.flatMap((event) =>
    event.type === 'step-sending'
      ? [{ key: event.data.step.key, attempt: event.data.attempt }]
      : [],
  );

describe('stale revisions', () => {
  test('a revision priced before a render went on, on an unchanged description, is applied', () => {
    const read = given(...described).view().revision;
    const film = given(...described, renderStarted, ...pictures, sending(s1, 1));

    const revision = film.revise(retake('s2')(draft), read);

    expect(revision.events.map((event) => event.type)).toEqual(['revised']);
  });

  test('a revision priced before another revision is refused as stale, with a fresh quote', () => {
    const read = given(...described).view().revision;
    const other = given(...described).revise(retake('s1')(draft));
    const film = given(...described, ...rendered, ...other.events);
    const change = retake('s3')(draft);

    const refused = refusedBy(() => film.revise(change, read));

    expect(refused?.kind).toBe('stale');
    expect(refused?.quote).toEqual(film.revise(change).quote);
  });
});

describe('continuing by extend', () => {
  const extending = testProfile({
    segment: 2,
    motion: 2,
    models: { ...profile.models, segment: testExtend },
  });
  // Three segments of two seconds: s1 opened on the keyframe, s2 and s3 extending the clip before.
  const story = draftFor({
    idea: { ...IDEA, seconds: 6 },
    segment: 2,
    limits: { min: 2, max: 15 },
    least: 1,
  });
  const segmentsOf = (steps: Step[]) =>
    steps.flatMap((step) => (step.kind === 'segment' ? [step] : []));
  const repeatsOf = (steps: Step[]) =>
    steps.flatMap((step) => (step.kind === 'film' ? step.request.repeats : []));

  test('the opening model opens the film on the keyframe, and extend continues each clip from its tail alone', () => {
    const steps = compileContinue(story, extending).steps;

    const [s1, s2, s3] = segmentsOf(steps);
    const tails = steps.filter((step) => step.kind === 'tail').map((step) => step.inputs);
    expect([s1?.model, s2?.model, s3?.model]).toEqual(['test-clip', 'test-extend', 'test-extend']);
    expect(s1?.request.first).toBe(steps.find((step) => step.kind === 'keyframe')?.key);
    expect([s2?.request.first, s3?.request.first]).toEqual([undefined, undefined]);
    expect(tails).toEqual([[s1?.key], [s2?.key]]);
    expect(steps.some((step) => step.kind === 'frame')).toBe(false);
    expect(repeatsOf(steps)).toEqual([0, 1.625, 1.625]);
  });

  test('extend, given no images, is told in words who each part shows', () => {
    const [s1, s2] = segmentsOf(compileContinue(story, extending).steps);

    const shows = story.storyboard.segments[1]?.shows ?? [];
    const cast = shows.flatMap((id) =>
      story.bible.references
        .filter((reference) => reference.id === id)
        .map(({ name, description }) => ({ name, description })),
    );
    expect(cast.length).toBeGreaterThan(0);
    expect(s2?.request.cast).toEqual(cast);
    expect(s1?.request.cast).toBeUndefined();
  });

  test('a part remade in place on an extend profile is made by the opening model, from frame to frame', () => {
    const before = compileContinue(story, extending).steps;
    const after = compileContinue(toRemakes(story, 's2').inPlace, extending).steps;

    const [s1, earlier, remade, s3] = segmentsOf(after);
    const frameOf = (clip?: Step) =>
      after.find((step) => step.kind === 'frame' && step.inputs[0] === clip?.key)?.key;
    expect(remade?.model).toBe('test-clip');
    expect(remade?.request.first).toBe(frameOf(s1));
    expect(remade?.request.last).toBe(frameOf(earlier));
    expect(s3?.key).toBe(segmentsOf(before)[2]?.key);
    expect(repeatsOf(after)).toEqual([0, 0, 1.625]);
  });

  test('extend needs motion shown, at least as long as what it repeats', () => {
    const short = testProfile({ ...extending, motion: 1 });

    expect(checkProfile(short)).toContain(
      'test-extend repeats 1.625 s, more than the 1 s of motion shown',
    );
  });
});

describe('judging', () => {
  const debugged = testProfile({ debug: { width: 320 } });
  const missing = (film: Film) =>
    film
      .plan()
      .steps.filter((step) => !isMade(film.state, step.key))
      .map(nameOf);

  test('a film is judged after it is joined, and drawn again as a debug film when the profile asks', () => {
    const kinds = (steps: Step[]) => steps.slice(-3).map((step) => step.kind);

    expect(kinds(compileContinue(draft, profile).steps)).toEqual(['segment', 'film', 'judge']);
    expect(kinds(compileContinue(draft, debugged).steps)).toEqual(['film', 'judge', 'debug']);
  });

  test('new thresholds make again only the judge, and asking for a debug film only the debug film', () => {
    const history = [...described, ...rendered];
    const calibrated = testProfile({ thresholds: { ...thresholdDefaults, dip: 6 } });

    expect(missing(Film.replay(history, calibrated))).toEqual(['judge']);
    expect(missing(Film.replay(history, debugged))).toEqual(['debug']);
  });
});

describe('takes', () => {
  const takesOf = (film: Film, id: string) =>
    film.view().parts.find((part) => part.kind === 'segment' && part.of === id)?.takes;
  const everyMade = (film: Film) =>
    film
      .plan()
      .steps.filter((step) => !isMade(film.state, step.key))
      .map((step) => made(step.key));

  test('a part lists the takes made of it, an earlier one selected or not, and a rewrite has none', () => {
    const history = [...described, ...rendered];
    history.push(...given(...history).revise(retake('s2')(draft)).events);
    history.push(...everyMade(given(...history)));
    history.push(...given(...history).revise(draft).events);
    const back = given(...history);

    const rewritten = back.revise(rewrite('s2', { action: 'the fox turns back' })(draft));

    expect(takesOf(back, 's2')).toEqual([0, 1]);
    expect(takesOf(back, 's3')).toEqual([0]);
    expect(takesOf(given(...history, ...rewritten.events), 's2')).toEqual([]);
  });
});

describe('continuing', () => {
  test('a clip just made has its last frame, tail and sound cut here, without a reservation', () => {
    const film = given(...described, renderStarted, ...pictures, made(s1.key));

    const { events, work } = then(film);

    expect(events).toEqual([]);
    expect(work.map((each) => `${each.do} ${nameOf(each.step)}`)).toEqual([
      'make frame:s1',
      'make tail:s1',
      'make sound:s1',
    ]);
  });
});

describe('retries count per render', () => {
  test('within one render, a transient failure is tried up to the limit and no more', () => {
    const film = given(
      ...described,
      renderStarted,
      ...pictures,
      ...tries(s1, defaults.retry.attempts, 'transient'),
    );

    const events = then(film).events;

    expect(events).toEqual([{ type: 'render-ended', data: { outcome: 'blocked' } }]);
  });

  test('a step that failed in an earlier render is tried again by the next one', () => {
    const film = given(
      ...described,
      renderStarted,
      ...pictures,
      ...tries(s1, defaults.retry.attempts, 'transient'),
      renderEnded,
    );

    const events = film.decide({ type: 'render', budget: fromUsd(1), until: 'film' });

    expect(sent(film, ...events)).toEqual([{ key: s1.key, attempt: defaults.retry.attempts + 1 }]);
  });

  test('a join that broke is made again by the next render, not by the one it broke in', () => {
    const broke: FilmEvent[] = [
      ...described,
      renderStarted,
      ...plan.filter((step) => step.kind !== 'film').map((step) => made(step.key)),
      {
        type: 'step-failed',
        data: { key: join.key, attempt: 1, kind: 'broken', reason: 'ffmpeg', cost: 0, at: AT },
      },
    ];

    const sameRender = then(given(...broke));
    const events = given(...broke, renderEnded).decide({
      type: 'render',
      budget: fromUsd(1),
      until: 'film',
    });

    expect(sameRender).toEqual({ events: [renderEnded], work: [] });
    expect(then(given(...broke, renderEnded), ...events).work).toEqual([
      { do: 'make', step: join, attempt: 2 },
    ]);
  });

  test('a refused step waits for the person, whatever render comes next', () => {
    const film = given(
      ...described,
      renderStarted,
      ...pictures,
      ...tries(s1, 1, 'refused'),
      renderEnded,
    );

    const events = film.decide({ type: 'render', budget: fromUsd(1), until: 'film' });

    expect(sent(film, ...events)).toEqual([]);
  });
});

describe('redrafts', () => {
  const [writer] = compileDraft(draft.idea, profile, 0).steps;
  if (writer?.kind !== 'writer') throw new Error('drafting is one writer step');
  const started = described[0];
  if (!started) throw new Error('the history starts the film');

  test('a writer that answered outside the schema is started again on its next take', () => {
    const film = given(started, ...tries(writer, 1, 'refused'), renderEnded);

    const events = film.decide({ type: 'redraft', budget: fromUsd(1) });

    expect(events).toEqual([{ type: 'redraft-started', data: { budget: fromUsd(1), take: 1 } }]);
    const [again] = sent(film, ...events);
    expect(again?.key).toBeDefined();
    expect(again?.key).not.toBe(writer.key);
  });

  test('a writer still at work is not drafted over', () => {
    const film = given(
      started,
      sending(writer, 1),
      { type: 'step-submitted', data: { key: writer.key, attempt: 1, requestId: 'r1' } },
      { type: 'render-halted', data: { reason: 'stopped', needs: 0 } },
    );

    const kind = refusal(() => film.decide({ type: 'redraft', budget: fromUsd(1) }));

    expect(kind).toBe('rendering');
  });

  test('a film already described is revised, not redrafted', () => {
    const film = given(...described);

    const kind = refusal(() => film.decide({ type: 'redraft', budget: fromUsd(1) }));

    expect(kind).toBe('not-drafting');
  });
});

describe('resolving an unknown outcome', () => {
  const reserved = priceStep(s1, profile);
  const unknown: FilmEvent[] = [
    ...described,
    renderStarted,
    ...pictures,
    sending(s1, 1),
    { type: 'step-unknown', data: { key: s1.key, attempt: 1, reason: 'a timeout' } },
  ];

  test('a charged request turns its reservation into spend, and the step can be sent again', () => {
    const film = given(...unknown);

    const events = film.resolve(s1.key, true);

    expect(events).toEqual([
      { type: 'step-resolved', data: { key: s1.key, attempt: 1, charged: true, cost: reserved } },
    ]);
    const after = given(...unknown, ...events).view();
    expect(after.spent).toBe(film.view().spent + reserved);
    expect(after.reserved).toBe(film.view().reserved - reserved);
    expect(sent(film, ...events)).toEqual([{ key: s1.key, attempt: 2 }]);
  });

  test('a request that was not charged releases its reservation', () => {
    const film = given(...unknown);

    const events = film.resolve(s1.key, false);

    const after = given(...unknown, ...events).view();
    expect(after.spent).toBe(film.view().spent);
    expect(after.reserved).toBe(film.view().reserved - reserved);
  });

  test('only an unknown outcome is resolved', () => {
    const film = given(...described, renderStarted, made(s1.key));

    const kind = refusal(() => film.resolve(s1.key, false));

    expect(kind).toBe('not-unknown');
  });
});
