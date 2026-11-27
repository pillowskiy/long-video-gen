import type {
  Check,
  DebugOutput,
  FilmOutput,
  Measures,
  Thumbnails,
  VerdictsOutput,
} from '#shared/api/contract.ts';

import foxExtend from '../../../../../docs/evidence/seams/fox-extend.debug.json';
import foxPlate from '../../../../../docs/evidence/seams/fox-plate.debug.json';
import foxDebugUrl from '../../../../../docs/evidence/seams/fox-plate-vs-extend.debug.mp4?url';
import market from '../../../../../docs/evidence/seams/market-extend.debug.json';
import marketDebugUrl from '../../../../../docs/evidence/seams/market-extend.debug.mp4?url';
import foxExtendSprite from './sprites/fox-extend.jpg?url';
import foxPlateSprite from './sprites/fox-plate.jpg?url';
import marketSprite from './sprites/market.jpg?url';

// Films joined from the seam study's real clips (docs/evidence/seams), so the screens show real
// verdicts, real measures and a real debug film. The study kept only debug films, so the debug
// film stands in for the film too. Its measures files predate the composer's own format, so they
// are rewritten to it here; the swing's limit is the fixtures' own, as the study judged none.
const SWING_LIMIT = 50;

type Evidence = typeof market;

const asset = (hash: string, mime: string) => ({ hash, mime, bytes: 1 });

/** Where the browser loads each evidence file from, by the hash the fixtures give it. */
export const evidenceAssets: Record<string, string> = {
  'evidence.market.debug': marketDebugUrl,
  'evidence.fox.debug': foxDebugUrl,
  'evidence.market.sprite': marketSprite,
  'evidence.fox-plate.sprite': foxPlateSprite,
  'evidence.fox-extend.sprite': foxExtendSprite,
};

// The seam study predates the sound's octave bands, sound texture, doubled frames and the bed of
// sound; the evidence carries none of them, so they are filled in as passing, not measured. Its
// verdicts predate the step of the sound's level too, which is filled in the same way.
function measuresOf({ fps, perFrame }: Evidence): Measures {
  return { fps, ...perFrame, bands: [] };
}

const unmeasured = (limit: number): Check => ({ value: 0, limit, ok: true });

// The sprites were made by apps/web/scripts/fixture-sprites.mjs: one frame a second, 160 × 90, ten a row.
const thumbnailsOf = (name: string, { fps, frames }: Evidence): Thumbnails => ({
  sprite: asset(`evidence.${name}.sprite`, 'image/jpeg'),
  every: 1,
  width: 160,
  height: 90,
  columns: 10,
  count: Math.ceil(frames / fps),
});

/** What the joined film's three local parts make: the film, its judgement, and its debug film. */
export type Joined = {
  film: FilmOutput;
  verdicts: VerdictsOutput;
  debug?: DebugOutput | undefined;
};

function outputOf(evidence: Evidence, name: string, debug: string): Joined {
  const film = asset(debug, 'video/mp4');
  const measures = asset(`evidence.${name}.measures`, 'application/json');
  const swing = (value: number): Check => ({ value, limit: SWING_LIMIT, ok: value <= SWING_LIMIT });
  // The browser fetches the measures like any asset; here they are a file made in memory.
  evidenceAssets[measures.hash] = URL.createObjectURL(
    new Blob([JSON.stringify(measuresOf(evidence))], { type: 'application/json' }),
  );

  return {
    film: {
      kind: 'film',
      asset: film,
      probe: {
        width: 854,
        height: 480,
        fps: evidence.fps,
        frames: evidence.frames,
        sound: Math.round((evidence.frames / evidence.fps) * 1000),
      },
      starts: evidence.segments.map((segment) => segment.start),
      thumbnails: thumbnailsOf(name, evidence),
    },
    verdicts: {
      kind: 'verdicts',
      measures,
      seams: evidence.verdicts.map(({ frame, ok, checks }) => ({
        frame,
        ok,
        checks: { ...checks, level: unmeasured(4), texture: unmeasured(3) },
      })),
      parts: evidence.segments.map((segment) => {
        const skips = evidence.skips.filter((at) => at >= segment.start && at < segment.end);
        return {
          start: segment.start,
          end: segment.end,
          skips,
          doubled: [],
          swing: swing(segment.swing),
          silence: unmeasured(8),
          ok: skips.length === 0 && segment.swing <= SWING_LIMIT,
        };
      }),
    },
    debug: { kind: 'debug', asset: film },
  };
}

export const marketOutput = outputOf(market, 'market', 'evidence.market.debug');
export const foxPlateOutput = outputOf(foxPlate, 'fox-plate', 'evidence.fox.debug');
export const foxExtendOutput = outputOf(foxExtend, 'fox-extend', 'evidence.fox.debug');
