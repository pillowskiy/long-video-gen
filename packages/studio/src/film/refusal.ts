import type { core } from 'zod';

export type RefusalKind =
  | 'started'
  | 'not-drafting'
  | 'not-described'
  | 'stale'
  | 'invalid'
  | 'rendering'
  | 'not-rendering'
  | 'not-unknown';

/** A command the film's rules turn down, with the kind a caller can act on and, if invalid, why. */
export class Refusal extends Error {
  readonly kind: RefusalKind;
  readonly issues: core.$ZodIssue[];

  constructor(kind: RefusalKind, issues: core.$ZodIssue[] = []) {
    super(kind);
    this.name = 'Refusal';
    this.kind = kind;
    this.issues = issues;
  }
}
