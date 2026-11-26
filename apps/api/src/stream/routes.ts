import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';

import type { FilmBody } from '../films/routes.ts';
import type { Logger } from '../logger.ts';
import type { Subscription } from './stream.ts';

/** What the stream asks of films. A film never started is `NotFound`. */
export interface FilmChanges {
  /** The film now, then each newer version of it as it is stored, until closed. */
  watch(id: string): Promise<Subscription<FilmBody>>;
}

/** Each change of a film as a server-sent event `film`, its id the film's version, its data the film's body. */
export function streamRoutes({ films, logger }: { films: FilmChanges; logger: Logger }) {
  return new Hono().get('/:id/stream', async (c) => {
    const id = c.req.param('id');
    const changes = await films.watch(id);

    return streamSSE(
      c,
      async (sse) => {
        sse.onAbort(changes.close);
        for await (const body of changes) {
          await sse.writeSSE({
            event: 'film',
            id: String(body.view.version),
            data: JSON.stringify(body),
          });
        }
      },
      async (error) => {
        changes.close();
        logger.error({ film: id, kind: 'internal', err: error }, 'the stream failed');
      },
    );
  });
}
