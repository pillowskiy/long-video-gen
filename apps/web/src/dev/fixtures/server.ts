import type {
  Description,
  FilmSummary,
  Micros,
  NewFilm,
  Part,
  Until,
} from '#shared/api/contract.ts';
import type { Transport } from '#shared/api/transport.ts';

import { evidenceAssets } from './evidence.ts';
import { drafts, fixtureFilms, fixtureProfiles } from './films.ts';
import { pictureFor } from './pictures.ts';
import { affectedBy, bodyOf, type Fact, type FixtureFilm, revise } from './stand-in.ts';

// The API's contract answered from memory, so every screen and state can be seen without it.
// Commands change the films for this page's life; a reload starts from the fixtures again.

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const refuse = (status: number, kind: string, message: string, more: object = {}) =>
  json(status, { error: { kind, message }, ...more });

// The fixtures read what our own client sent.
const read = (init: RequestInit) => (typeof init.body === 'string' ? JSON.parse(init.body) : {});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Issue = { path: string; message: string };

function problemsWith({ bible, storyboard }: Description): Issue[] {
  const empty = (path: (string | number)[], text: string): Issue[] =>
    text.trim() === ''
      ? [{ path: path.join('.'), message: 'Write at least a few words here.' }]
      : [];

  return [
    ...(['style', 'mood', 'camera'] as const).flatMap((name) =>
      empty(['bible', 'look', name], bible.look[name]),
    ),
    ...bible.references.flatMap((reference, index) => [
      ...empty(['bible', 'references', index, 'name'], reference.name),
      ...empty(['bible', 'references', index, 'description'], reference.description),
    ]),
    ...empty(['storyboard', 'opening', 'description'], storyboard.opening.description),
    ...storyboard.segments.flatMap((segment, index): Issue[] => [
      ...empty(['storyboard', 'segments', index, 'action'], segment.action),
      ...empty(['storyboard', 'segments', index, 'camera'], segment.camera),
      ...segment.lines.flatMap((line, at) =>
        empty(['storyboard', 'segments', index, 'lines', at, 'text'], line.text),
      ),
      ...(segment.seconds >= 0.92 && segment.seconds <= 15
        ? []
        : [
            {
              path: `storyboard.segments.${index}.seconds`,
              message: `segment ${segment.id} lasts ${segment.seconds} s, the model makes 0.92 to 15 s`,
            },
          ]),
    ]),
  ];
}

const invalid = (issues: Issue[]) =>
  json(422, { error: { kind: 'invalid', message: 'The description is not valid.', issues } });

export function fixtureTransport(): Transport {
  let films = fixtureFilms();
  const listeners = new Map<string, Set<(data: string) => void>>();
  const tickers = new Map<string, ReturnType<typeof setInterval>>();
  const conflicted = new Set<string>();

  const find = (id: string) => films.find((film) => film.id === id);
  const keep = (film: FixtureFilm) => {
    films = films.map((each) => (each.id === film.id ? film : each));
    return film;
  };
  const save = (film: FixtureFilm) => {
    keep(film);
    const data = JSON.stringify(bodyOf(film));
    for (const listener of listeners.get(film.id) ?? []) listener(data);
    return film;
  };

  const summaryOf = (film: FixtureFilm): FilmSummary => ({
    id: film.id,
    title: film.title,
    stage: film.description ? 'described' : 'drafting',
    run: film.run,
    spent: bodyOf(film).view.spent,
    version: film.version,
    updated: new Date().toISOString(),
  });

  const draftLater = (id: string, idea?: NewFilm['idea']) =>
    setTimeout(() => {
      const film = find(id);
      if (!film || film.description) return;

      const base = film.world === 'boat' ? drafts.boat : drafts.fox;
      save({
        ...film,
        description: { ...base, idea: idea ?? base.idea },
        version: film.version + 2,
        revision: 1,
        run: { kind: 'idle' },
        writer: { status: 'made' },
      });
    }, 2_500);

  // A render moves on every beat: one submitted part is made, what was sending is submitted, and
  // what became ready is sent; with nothing left in flight, the render ends.
  const advance = (id: string) => {
    const film = find(id);
    if (!film || film.run.kind !== 'running' || film.run.until === 'draft') {
      clearInterval(tickers.get(id));
      return;
    }

    const { until } = film.run;
    const facts = { ...film.facts };
    const entries = Object.entries(facts);
    const done = entries.find(([, fact]) => fact.status === 'submitted');
    if (done) facts[done[0]] = { status: 'made' };
    for (const [part, fact] of entries) {
      if (fact.status === 'sending') facts[part] = { status: 'submitted' };
    }

    const inScope = (part: Part) =>
      until === 'film' || part.kind === 'reference' || part.kind === 'keyframe';
    const next = bodyOf({ ...film, facts }).view.parts.filter(
      (part) => part.status === 'ready' && inScope(part),
    );
    for (const part of next)
      facts[part.of ?? 'film'] = { status: part.kind === 'film' ? 'made' : 'sending' };

    const busy = Object.values(facts).some(
      (fact) => fact.status === 'sending' || fact.status === 'submitted',
    );
    save({
      ...film,
      facts,
      version: film.version + 1,
      run: busy || next.length > 0 ? film.run : { kind: 'idle' },
    });
  };

  const render = (id: string, { budget, until }: { budget: Micros; until: Until }) => {
    const film = find(id);
    if (!film?.description) return refuse(409, 'not-described', 'The film has no description yet.');
    if (film.run.kind === 'running')
      return refuse(409, 'rendering', 'A render is already running.');

    const { spent } = bodyOf(film).view;
    save({
      ...film,
      run: { kind: 'running', budget, until, spentBefore: spent },
      version: film.version + 1,
    });
    clearInterval(tickers.get(id));
    tickers.set(
      id,
      setInterval(() => advance(id), 1_500),
    );
    advance(id);
    return json(202);
  };

  const routes: [string, RegExp, (params: string[], init: RequestInit) => Response][] = [
    ['GET', /^\/api\/profiles$/, () => json(200, fixtureProfiles)],
    ['GET', /^\/api\/films$/, () => json(200, films.map(summaryOf))],
    [
      'POST',
      /^\/api\/films$/,
      (_, init) => {
        const { idea, budget }: NewFilm = read(init);
        const id = `fx-new-${films.length + 1}`;
        films = [
          {
            id,
            title: idea.text,
            world: idea.aspect === '9:16' ? 'boat' : 'fox',
            description: null,
            version: 1,
            revision: 0,
            run: { kind: 'running', budget, until: 'draft', spentBefore: 0 },
            writer: { status: 'submitted' },
            facts: {},
            extra: 0,
          },
          ...films,
        ];
        draftLater(id, idea);
        return json(202, { id });
      },
    ],
    [
      'GET',
      /^\/api\/films\/([^/]+)$/,
      ([id = '']) => {
        const film = find(id);
        return film ? json(200, bodyOf(film)) : refuse(404, 'not-found', `There is no film ${id}.`);
      },
    ],
    [
      'POST',
      /^\/api\/films\/([^/]+)\/quote$/,
      ([id = ''], init) => {
        const film = find(id);
        const { description }: { description: Description } = read(init);
        if (!film?.description)
          return refuse(409, 'not-described', 'The film has no description yet.');

        const issues = problemsWith(description);
        if (issues.length > 0) return invalid(issues);

        const affects = affectedBy(film, description);
        return json(200, { affects, quote: bodyOf(revise(film, description)).view.quote });
      },
    ],
    [
      'POST',
      /^\/api\/films\/([^/]+)\/revisions$/,
      ([id = ''], init) => {
        const {
          description,
          expectedVersion,
        }: { description: Description; expectedVersion: number } = read(init);
        let film = find(id);
        if (!film?.description)
          return refuse(409, 'not-described', 'The film has no description yet.');

        // This film was revised elsewhere a moment ago, so the first revision sent to it is stale.
        if (id === 'fx-stale' && !conflicted.has(id)) {
          conflicted.add(id);
          film = keep({ ...film, version: film.version + 1, revision: film.revision + 1 });
        }
        if (expectedVersion !== film.revision) {
          const quote = bodyOf(revise(film, description)).view.quote;
          return refuse(409, 'stale', 'The film changed since this revision was priced.', {
            quote,
          });
        }

        const issues = problemsWith(description);
        if (issues.length > 0) return invalid(issues);

        return json(200, bodyOf(save(revise(film, description))));
      },
    ],
    ['POST', /^\/api\/films\/([^/]+)\/renders$/, ([id = ''], init) => render(id, read(init))],
    [
      'POST',
      /^\/api\/films\/([^/]+)\/stop$/,
      ([id = '']) => {
        const film = find(id);
        if (film?.run.kind !== 'running')
          return refuse(409, 'not-rendering', 'Nothing is running.');

        clearInterval(tickers.get(id));
        save({
          ...film,
          run: { kind: 'halted', reason: 'stopped', needs: 0 },
          version: film.version + 1,
        });
        return json(202);
      },
    ],
    [
      'POST',
      /^\/api\/films\/([^/]+)\/redraft$/,
      ([id = ''], init) => {
        const film = find(id);
        const { budget }: { budget: Micros } = read(init);
        if (!film || film.description)
          return refuse(409, 'described', 'The film is already drafted.');

        save({
          ...film,
          run: { kind: 'running', budget, until: 'draft', spentBefore: film.extra },
          writer: { status: 'submitted' },
          version: film.version + 1,
        });
        draftLater(id);
        return json(202);
      },
    ],
    [
      'POST',
      /^\/api\/films\/([^/]+)\/steps\/([^/]+)\/resolve$/,
      ([id = '', key = ''], init) => {
        const film = find(id);
        const { charged }: { charged: boolean } = read(init);
        const before = film && bodyOf(film);
        const part = before?.view.parts.find((each) => each.key === key);
        if (!film || !before || part?.status !== 'unknown') {
          return refuse(409, 'not-unknown', 'That request is not of unknown outcome.');
        }

        const reason = `transient: you said it was ${charged ? '' : 'not '}charged`;
        const fact: Fact = { status: 'failed', reason };
        const resolved =
          part.kind === 'writer'
            ? { ...film, writer: fact }
            : { ...film, facts: { ...film.facts, [part.of ?? 'film']: fact } };
        const extra = charged ? before.view.reserved - bodyOf(resolved).view.reserved : 0;
        return json(
          200,
          bodyOf(save({ ...resolved, extra: film.extra + extra, version: film.version + 1 })),
        );
      },
    ],
  ];

  return {
    label: 'Design fixtures',
    async fetch(path, init) {
      const method = init.method ?? 'GET';
      await pause(path.endsWith('/quote') ? 350 : 150);

      for (const [verb, pattern, answer] of routes) {
        const match = pattern.exec(path);
        if (match && verb === method) return answer(match.slice(1), init);
      }
      return refuse(404, 'not-found', `No fixture answers ${method} ${path}.`);
    },
    listen(path, _event, onData) {
      const id = /^\/api\/films\/([^/]+)\/stream$/.exec(path)?.[1] ?? '';
      const subscribed = listeners.get(id) ?? new Set();
      subscribed.add(onData);
      listeners.set(id, subscribed);
      return () => subscribed.delete(onData);
    },
    asset: (hash) => evidenceAssets[hash] ?? pictureFor(hash),
  };
}
