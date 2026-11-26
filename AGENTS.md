# long-video

One idea in, one continuous long video out: short parts generated on fal and joined without visible seams. Why: `docs/philosophy.md`. The model: `docs/model.md`. Decisions: `docs/adr/`. Evidence: `docs/investigate.md`. How code is split: `ARCHITECTURE.md`. How we test: `TESTING.md`.

## How we work

- A question gets an answer, not an implementation. Build only what the owner agreed to; a critique ("why is this so?") is a question, not an order to rewrite.
- Decide reversible local questions yourself and say what you decided. Ask only about scope, money spent on fal, data deletion and choices that are costly to undo; never reopen what was agreed.
- The model comes first: the person's story, then the lifecycle and its rules, then the ADR, then scenarios, then code.
- Start from the smallest model that meets the requirement. No entity, table, port or abstraction from a hint; report what you removed as well as what you added.
- Fix causes, not symptoms. A guard, timer, fallback, cache or retry needs a named cause; when the cause cannot be fixed now, leave the symptom visible and write it down as known debt.
- Facts need evidence: a command and its output, or `file:line`. Mark what was not verified.
- Never spend fal money without the owner's go-ahead, and never inside tests. Paid runs are evals with a budget argument.
- Replies to the owner are in Ukrainian; everything in the repository is in English.

## How we write code

- Names are the domain's: film, bible, reference, storyboard, keyframe, segment, takes, step, model, strategy, profile, revision, quote, budget, event, engine, codec, composer, assets. Functions are verbs (`compile`, `quote`, `decide`, `next`, `evolve`, `revise`); lookups are `find`/`list`, conversions `to`, checks `is`/`has`.
- State is a discriminated union decided by a pure function, never a set of boolean flags.
- A check reads through a named value: `const fits = ...; if (!fits) ...`, and an awaited value is named before it is used (lint enforces it).
- Input from outside (the writer's output, an HTTP body, a provider response) is parsed by one schema at the edge; inside, types are trusted. No casts and no type gymnastics.
- A provider's or a tool's detail stays in its adapter. The core never names a vendor.
- An event carries an explicit payload; a change of state gets its own event.
- Logical blocks are separated by a blank line, and intermediate values get names.
- Comments are one line and say only a non-obvious why or a port's contract; no decorative symbols, no ADR or ticket numbers in code.
- Libraries read no environment; only an app's composition root does.

## Docs

- `AGENTS.md`, `ARCHITECTURE.md`, `TESTING.md` and `docs/philosophy.md` state principles and are approved by the owner. Agents propose changes to them and do not edit them unasked.
- An ADR records a decision the owner agreed to, never a conclusion reached alone; what is not agreed stays an open question in `docs/model.md`. It has Status, Sources, Context, Decision, Alternatives (each with the reason it was rejected) and Consequences (lasting trade-offs, not to-dos). A superseded ADR is marked, and its successor says what changed and why.
- Plans that spend the owner's money or time (budget splits, eval sizes) are asked, not decided.
- Cite what a source says, not what it suggests.

## Git

- Commit or push only when asked. Conventional Commits, lowercase subject, no attribution trailers.
- Commits follow slices of meaning (the model, the adapter, the screen), not layers, and not too many.
- Done means `pnpm check` is green and the change is verified where it matters; say what was not verified.
