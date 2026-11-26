// Pre-commit guard: secrets never enter git, whatever .gitignore says.
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';

const SECRET_FILE = [/^\.env(?!\.example$)/, /\.env$/, /\.(pem|key)$/, /^id_(rsa|ed25519)/];
const PRIVATE_KEY = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;
// fal keys are a key id and a secret joined by a colon.
const FAL_KEY = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}\b/;

// numstat marks a binary file with "-" counts; its content is not text a key could hide in.
const staged = execFileSync(
  'git',
  ['diff', '--cached', '--numstat', '--no-renames', '--diff-filter=ACMR'],
  { encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [added, , file] = line.split('\t');
    return { file, isBinary: added === '-' };
  });

const found = staged
  .filter(({ file, isBinary }) => {
    if (SECRET_FILE.some((pattern) => pattern.test(basename(file)))) return true;
    if (isBinary) return false;
    const content = execFileSync('git', ['show', `:${file}`], { encoding: 'utf8' });
    return PRIVATE_KEY.test(content) || FAL_KEY.test(content);
  })
  .map(({ file }) => file);

if (found.length) {
  console.error(`secrets: refusing to commit ${found.join(', ')}. Keep keys in .env.`);
  process.exit(1);
}
