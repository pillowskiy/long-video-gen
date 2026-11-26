import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

import { refuseInvalid } from '../http.ts';
import { type AssetFiles, serveAsset } from './files.ts';

// A hash is all the path may name, so it never reaches outside where files live.
const asset = z.object({ hash: z.string().regex(/^[0-9a-f]{64}$/) });

export function assetRoutes({ assets }: { assets: AssetFiles }) {
  return new Hono().get('/:hash', zValidator('param', asset, refuseInvalid), (c) =>
    serveAsset(assets, c.req.valid('param').hash, c.req.header('range')),
  );
}
