import type { core } from 'zod';

import type { Quote } from './events.ts';

export type RefusalKind =
  | 'started'
  | 'not-drafting'
  | 'not-described'
  | 'stale'
  | 'invalid'
  | 'rendering'
  | 'not-rendering'
  | 'not-unknown';

/**
 * A command the film's rules turn down, with the kind a caller can act on: if invalid, why; if a
 * revision is stale, its price against the description as it is now.
 */
export class Refusal extends Error {
  readonly kind: RefusalKind;
  readonly issues: core.$ZodIssue[];
  readonly quote: Quote | undefined;

  constructor(kind: RefusalKind, issues: core.$ZodIssue[] = [], quote?: Quote) {
    super(kind);
    this.name = 'Refusal';
    this.kind = kind;
    this.issues = issues;
    this.quote = quote;
  }
}
