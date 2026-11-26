// Makes the thumbnail sprites of the seam study's films for the design fixtures. It is run once, by
// hand, from the repository's root: `node apps/web/scripts/fixture-sprites.mjs`. Neither the app
// nor its dev server ever runs ffmpeg; the fixtures serve the sprites it leaves as they are.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const evidence = 'docs/evidence/seams';
const sprites = 'apps/web/src/dev/fixtures/sprites';

// The study kept debug films: the film is the top 960 × 540, the measures panel below it. The fox
// film shows two films side by side, the fixed shot on the left and the extended one on the right.
const films = [
  { name: 'market', source: 'market-extend.debug.mp4', crop: '960:540:0:0' },
  { name: 'fox-plate', source: 'fox-plate-vs-extend.debug.mp4', crop: '960:540:0:0' },
  { name: 'fox-extend', source: 'fox-plate-vs-extend.debug.mp4', crop: '960:540:960:0' },
];

mkdirSync(sprites, { recursive: true });
for (const { name, source, crop } of films) {
  // One frame a second, 160 px wide, ten to a row: what the fixtures' thumbnails say they hold.
  const filter = `fps=1,crop=${crop},scale=160:-2,tile=10x4`;
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    `${evidence}/${source}`,
    '-vf',
    filter,
    '-frames:v',
    '1',
    '-q:v',
    '5',
    `${sprites}/${name}.jpg`,
  ]);
  console.log(`made ${sprites}/${name}.jpg`);
}
