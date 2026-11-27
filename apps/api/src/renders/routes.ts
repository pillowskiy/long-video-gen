import { zValidator } from '@hono/zod-validator';
import type { Micros, Until } from '@long-video/studio';
import { Hono } from 'hono';
import { z } from 'zod';

import { refuseInvalid } from '../http.ts';
import type { RenderBody } from '../types.ts';

/** What the render routes ask of a film's writer. A film never started is `NotFound`; a refused command is a `Refusal`. */
export interface RenderUseCases {
  /** Starts a render within the budget, aiming at the whole film or only at its keyframes. */
  start(id: string, budget: Micros, until: Until): Promise<void>;
  /** Stops the render; requests already accepted are still followed to their results. */
  stop(id: string): Promise<void>;
}

const render = z.object({
  budget: z.number().int().nonnegative(),
  until: z.enum(['film', 'keyframes']),
}) satisfies z.ZodType<RenderBody>;

export function renderRoutes({ renders }: { renders: RenderUseCases }) {
  return new Hono()
    .post('/:id/renders', zValidator('json', render, refuseInvalid), async (c) => {
      const { budget, until } = c.req.valid('json');
      await renders.start(c.req.param('id'), budget, until);
      return c.body(null, 202);
    })
    .post('/:id/stop', async (c) => {
      await renders.stop(c.req.param('id'));
      return c.body(null, 202);
    });
}
