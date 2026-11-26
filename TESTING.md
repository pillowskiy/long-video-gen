# Testing

A test pins what a person or the product depends on and reads as a scenario in the model's language. There are few tests, and each is worth its code. A scenario usually comes before the code, because it says what a person expects. A test derived from code already written only repeats the implementation, mistakes included.

## Commands

- `pnpm test` runs every spec.
- `pnpm test <path>` runs one area.
- `pnpm check` runs everything CI checks on a pull request.

Runs against real fal spend money and never run in `pnpm test` or in pull-request CI.

## Placement

Scenarios live in their owner's `__tests__/` and are named after the flow. The scenario language, `<area>.dsl.ts`, lives there too: a few verbs that take the actor first. Test doubles and fixtures live in `testing/`. Production code never reaches into either.

## Levels

- **Decisions.** `decide` is tested in its own idiom: given events, when a command, then events. It needs no mocks, and reads as the film's rules.
- **Properties, for the rules the design rests on:**
  - **Incremental equals from scratch.** After any revisions and renders, a film has exactly the outputs a fresh render of its final description would need. It runs over generated descriptions through the pure `compile`.
  - **Resume.** Stopping after any event and starting again never sends a request twice. It runs on an in-memory fake engine.
  - **Budget.** Spent plus reserved never exceeds the budget, at any point. It runs on the same fake.
- **The write-ahead contract.** A slow consumer stores each event with a delay; the test asserts that no request reaches the engine while its `step-sending` is unstored.
- **Scenarios, the main level.** They run the real flow, codec and composer with a fake engine that makes media with ffmpeg:
  - an idea becomes a film;
  - a refused part waits while the rest finishes;
  - an unknown outcome is held, never resent;
  - a retake costs one part;
  - the budget halts a render.
- **The composer and the measures on real clips,** using fixtures kept from real runs.
- **One API scenario:** a render resumes after the API restarts.

## Test doubles and fixtures

We replace only what we do not control: the generation provider. Our own code, the codec and the store are never mocked.

- **The fake engine** makes synthetic media with ffmpeg, so seams and measures work on real pixels. It can be told to be slow, fail, refuse or leave an outcome unknown.
- **Fixtures** are a few short, small clips and images kept from real runs, with their eased endings, colour shifts and missed frames.
- **The requests our models build are validated against each endpoint's published schema,** kept in the repository.

## Real runs

Real runs against fal are rare and purposeful, and they spend in the order that buys the most certainty first:

1. **Checks of cents:**
   - the writer on 5 ideas;
   - seed reproducibility;
   - billing of a refusal;
   - access to billing events.
2. **Smoke runs** on the `smoke` profile with a fixture description.
3. **Evals** on short 768p films.
4. **The finished films.**

Every real run reports what was quoted against what fal billed. A person scores every delivered film on five points: identity, style, seams, story, audio.

## Example

```ts
test('a retake costs one part', async () => {
  const film = await person.drafts('a fox crosses a frozen river at dawn', { seconds: 48 });
  await person.renders(film);

  const revision = person.retakes(film, 's2');

  expect(revision.affects).toEqual(['seg:s2', 'film']);
});
```

Grounded in:

- Fowler, [Unit Test](https://martinfowler.com/bliki/UnitTest.html);
- Vocke, [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html);
- Dudycz, [Testing event sourcing](https://event-driven.io/en/testing_event_sourcing_emmett_edition/);
- Mokhov, Mitchell, Peyton Jones, [Build Systems à la Carte](https://www.microsoft.com/en-us/research/uploads/prod/2018/03/build-systems.pdf).
