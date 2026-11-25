# long-video

One idea in, one continuous long video out. Video models make 5-15 s at a time; this project plans a film as one continuous take, generates its parts on fal with MiniMax H3, and joins them without visible seams. The person sees the price before every render, retake and edit, and can fix one part without regenerating the film.

**Status:** research and design. The model and its decisions are agreed; the code comes next. This README grows into the full one (how to run, trade-offs, the cost of a minute, the finished videos) with the first working slice.

## Read in this order

1. `docs/philosophy.md`: what we build and the principles behind it.
2. `docs/model.md`: the model. The description of a film, how it becomes steps, decisions and scheduling, the flow, paying at most once, revisions and what they cost, the data formats, the first slice, open questions.
3. `docs/adr/`: each agreed decision with its alternatives and consequences.
4. `docs/investigate.md`: the evidence. The task line by line, what breaks when clips are joined, how products and research do it, what fal offers, what a minute and a test run cost, the hypotheses, how products present the workflow.
5. `ARCHITECTURE.md` and `TESTING.md`: how the code is split and how it is tested.

## Working on it

Node 24 and pnpm 11 come from `package.json`.

```sh
pnpm install
pnpm check          # format, lint, boundaries, types, tests: what CI runs
```

- **Commits** follow Conventional Commits and are checked by commitlint.
- **Before a commit,** staged files are linted and formatted, and a guard refuses secrets.
- **CI** runs on every pull request:
  - a secrets scan;
  - a size signal;
  - `pnpm check`.

  A merge into `main` runs the same gate with scenarios shuffled.

The fal key lives in `.env` as `FAL_KEY` and never in git.
