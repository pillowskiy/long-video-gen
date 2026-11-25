// Pre-commit guard: secrets never enter git, whatever .gitignore says.
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';

const SECRET_FILE = [/^\.env(?!\.example$)/, /\.env$/, /\.(pem|key)$/, /^id_(rsa|ed25519)/];
const PRIVATE_KEY = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;
// fal keys are a key id and a secret joined by a colon.
const FAL_KEY = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}\b/;

const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter(Boolean);

const found = staged.filter((file) => {
  if (SECRET_FILE.some((pattern) => pattern.test(basename(file)))) return true;
  const content = execFileSync('git', ['show', `:${file}`], { encoding: 'utf8' });
  return PRIVATE_KEY.test(content) || FAL_KEY.test(content);
});

if (found.length) {
  console.error(`secrets: refusing to commit ${found.join(', ')}. Keep keys in .env.`);
  process.exit(1);
}
