# Testing

A test pins what a person or the product depends on and reads as a scenario in the model's language. There are few tests, and each is worth its code. A scenario usually comes before the code, because it says what a person expects. A test derived from code already written only repeats the implementation, mistakes included.

## Commands

- `pnpm test` runs every spec.
- `pnpm test <path>` runs one area.
- `pnpm check` runs everything CI checks on a pull request.

Runs against real fal spend money and never run in `pnpm test` or in pull-request CI.

## Placement

Scenarios live in their owner's `__tests__/` and are named after the flow. The scenario language, `<area>.dsl.ts`, lives there too: a few verbs that take the actor first. Test doubles live in `testing/`. Production code never reaches into either.

## Levels

- **Decisions.** The decider is tested in its own idiom: given events, when a command, then events. It needs no mocks, and reads as the film's rules.
- **Properties, for the rules the design rests on,** over generated descriptions, revisions and crash points:
  - **Incremental equals from scratch.** After any revisions and renders, a film has exactly the outputs a fresh render of its final description would need.
  - **Reach.** A revision makes only the steps its keys say.
  - **Resume.** Stopping after any event and starting again never sends a request twice.
  - **Budget.** Spent plus reserved never exceeds the budget.
  - **Honest quote.** Without failures and retakes, a render spends its certain quote.
- **Scenarios, the main level.** They run the real flow with the real codec and composer and a fake engine, and show a flow the way a person meets it:
  - an idea becomes a film;
  - a failed part is retried;
  - a refused part waits while the rest finishes;
  - a fix costs one part;
  - the budget halts a render;
  - a lost request is found, not resent.
- **API scenarios** show what only the running API shows: resuming after a restart on a real store, and the event stream.
- **E2E** arrives with the web: a few key journeys in a browser.

## Test doubles

We replace only what we do not control: the generation provider. Our own code, the codec and the store are never mocked.

- **The fake engine** makes synthetic media with ffmpeg, so seams and measures work on real pixels. It can be told to be slow, fail, refuse, miss a frame or lose a request.
- **The recorded engine** replays a real run: its requests, responses and files. The composer, the measures, the decider and the flow are thereby tested on real non-deterministic outputs for free.

A double is checked against the real thing:

- the requests our cards build are validated against each endpoint's published schema, kept in the repository;
- every real run is recorded and becomes a fixture.

## Real runs

Real runs against fal are rare, purposeful and recorded, and they spend in the order that buys the most certainty first:

1. **Checks of cents:**
   - seed reproducibility;
   - whether the repeated head of an extend is billed;
   - whether a refusal is billed;
   - access to fal's request history.
2. **Smoke runs** on the `smoke` profile.
3. **Evals** on short 768p segments.
4. **The finished films.**

An eval runs profiles over fixed ideas under a hard budget. It reports:

- quote against spend;
- seam measures;
- drift across the film;
- the doubtful rate;
- the films themselves.

A person scores the films, because every automatic measure is a proxy.

## Example

```ts
test('a fix costs one part', async () => {
  const film = await person.drafts('a fox crosses a frozen river at dawn', { seconds: 30 });
  await person.renders(film);

  const fix = film.revise(retake('s2'));

  expect(fix.affects).toEqual(['s2']);
});
```

Grounded in:

- Fowler, [Unit Test](https://martinfowler.com/bliki/UnitTest.html);
- Vocke, [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html);
- Dudycz, [Testing event sourcing](https://event-driven.io/en/testing_event_sourcing_emmett_edition/);
- Mokhov, Mitchell, Peyton Jones, [Build Systems à la Carte](https://www.microsoft.com/en-us/research/uploads/prod/2018/03/build-systems.pdf).
