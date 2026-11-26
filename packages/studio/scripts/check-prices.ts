// Compares the unit price each fal model declares with fal's pricing API, and fails on a mismatch.
// Free: it reads prices and runs nothing. Run from the repository root: node --env-file=.env packages/studio/scripts/check-prices.ts
import { z } from 'zod';

import {
  flux2Flash,
  flux2FlashEdit,
  h3ImageToVideo,
  h3MaxExtend,
  h3MaxReferenceToVideo,
  h3MaxTurboExtend,
  h3MaxTurboImageToVideo,
} from '../src/fal/index.ts';
import { type AnimateRequest, type DrawRequest, totalOf, toUsd } from '../src/index.ts';

const credentials = process.env.FAL_KEY;
if (!credentials) throw new Error('FAL_KEY is not set');

const look = { style: 'plain', mood: 'calm', camera: 'still' };
// fal's base unit price for H3 is its rate at 480p, the lowest; a picture's is one megapixel.
const second: AnimateRequest = {
  action: 'a still shot',
  camera: 'still',
  sound: 'quiet',
  lines: [],
  look,
  seconds: 1,
  first: 'frame',
  references: [],
  picture: { aspect: '16:9', height: 480 },
};
const megapixel: DrawRequest = {
  subject: 'a still shot',
  look,
  references: [],
  picture: { aspect: '1:1', height: 1024 },
};

const declared = [
  ...[
    h3ImageToVideo,
    h3MaxReferenceToVideo,
    h3MaxTurboImageToVideo,
    h3MaxExtend,
    h3MaxTurboExtend,
  ].map((model) => ({
    endpoint: model.endpoint,
    per: 'second at 480p',
    price: toUsd(totalOf(model.price(second))),
  })),
  ...[flux2Flash, flux2FlashEdit].map((model) => ({
    endpoint: model.endpoint,
    per: 'megapixel',
    price: toUsd(totalOf(model.price(megapixel))),
  })),
];

const pricing = z.object({
  prices: z.array(
    z.object({
      endpoint_id: z.string(),
      unit_price: z.number(),
      unit: z.string(),
      currency: z.string(),
    }),
  ),
});

const ids = declared.map((each) => each.endpoint).join(',');
const response = await fetch(`https://api.fal.ai/v1/models/pricing?endpoint_id=${ids}`, {
  headers: { Authorization: `Key ${credentials}`, Accept: 'application/json' },
});
if (!response.ok) throw new Error(`fal's pricing API answered ${response.status}`);

const body: unknown = await response.json();
const { prices } = pricing.parse(body);

const rows = declared.map(({ endpoint, per, price }) => {
  const listed = prices.find((each) => each.endpoint_id === endpoint);
  const matches = listed !== undefined && Math.abs(listed.unit_price - price) < 1e-9;
  return {
    endpoint,
    ours: `${price} USD per ${per}`,
    fal: listed ? `${listed.unit_price} ${listed.currency} per ${listed.unit}` : 'not listed',
    matches,
  };
});
console.table(rows);

const mismatched = rows.filter((row) => !row.matches);
if (mismatched.length > 0) {
  console.error(`${mismatched.length} of ${rows.length} prices differ from fal's`);
  process.exit(1);
}
