import { Refusal, type RefusalKind } from '@long-video/studio';
import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { core } from 'zod';

import { NotFound } from './errors.ts';
import type { Logger } from './logger.ts';

export type ErrorKind = RefusalKind | 'not-found' | 'internal';

/** What every failed request answers with. */
export type ErrorBody = {
  error: { kind: ErrorKind; message: string; issues?: { path: string; message: string }[] };
};

const MESSAGES: Record<RefusalKind, string> = {
  started: 'the film has already started',
  'not-drafting': 'the film is not waiting for its draft',
  'not-described': 'the film has no description yet',
  stale: 'the film changed after this revision was priced',
  invalid: 'the input breaks its rules',
  rendering: 'the film is being made',
  'not-rendering': 'the film is not being made',
  'not-unknown': 'the outcome of this step is not unknown',
};

const errorBody = (kind: ErrorKind, message: string, issues: core.$ZodIssue[] = []): ErrorBody => ({
  error: {
    kind,
    message,
    ...(issues.length > 0
      ? { issues: issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) }
      : {}),
  },
});

/** A validator's hook: input outside its schema is refused as invalid, with every issue found. */
export function refuseInvalid(result: {
  success: boolean;
  error?: { issues: core.$ZodIssue[] };
}): void {
  if (!result.success) throw new Refusal('invalid', result.error?.issues ?? []);
}

/** Maps what went wrong to its status: unknown films 404, refusals 409, invalid input 422. */
export function errorHandler(logger: Logger): ErrorHandler {
  return (error, c) => {
    const where = { method: c.req.method, path: c.req.path };

    if (error instanceof NotFound) {
      logger.warn({ ...where, kind: 'not-found' }, error.message);
      return c.json(errorBody('not-found', error.message), 404);
    }

    // A body that is not JSON never reaches its schema; it is invalid input all the same.
    if (error instanceof HTTPException) {
      logger.warn({ ...where, kind: 'invalid' }, error.message);
      return c.json(errorBody('invalid', error.message), 422);
    }

    if (error instanceof Refusal) {
      const { kind, issues, quote } = error;
      logger.warn({ ...where, kind }, MESSAGES[kind]);

      const body = errorBody(kind, MESSAGES[kind], issues);
      // A stale revision is answered with its price now, so the person can decide again.
      if (quote) return c.json({ ...body, quote }, 409);
      return c.json(body, kind === 'invalid' ? 422 : 409);
    }

    logger.error({ ...where, kind: 'internal', err: error }, 'the request failed');
    return c.json(errorBody('internal', 'something went wrong'), 500);
  };
}

export const notFound: NotFoundHandler = (c: Context) =>
  c.json(errorBody('not-found', `there is no ${c.req.method} ${c.req.path}`), 404);
