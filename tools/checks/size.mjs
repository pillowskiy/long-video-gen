// Pull request size signal. Warns, never blocks: some changes are big for a reason.
import { execFileSync } from 'node:child_process';

const BASE = process.env.SIZE_BASE ?? 'origin/main';
const LIMITS = { files: 40, lines: 1000 };
const GENERATED = [/^pnpm-lock\.yaml$/, /^evals\/reports\//];

const stats = execFileSync('git', ['diff', '--numstat', `${BASE}...HEAD`], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .map((line) => line.split('\t'))
  .filter(([, , file]) => !GENERATED.some((pattern) => pattern.test(file)));

const files = stats.length;
const lines = stats.reduce(
  (sum, [added, removed]) => sum + (Number(added) || 0) + (Number(removed) || 0),
  0,
);
const summary = `${files} files, ${lines} lines changed (limits ${LIMITS.files} and ${LIMITS.lines})`;

if (files > LIMITS.files || lines > LIMITS.lines) {
  console.log(`::warning title=Large change::${summary}. Split it unless it cannot be split.`);
} else {
  console.log(`size: ${summary}`);
}
