import { type Clock, systemClock } from './clock.ts';

export type Retry = {
  /** Tries of a step that fails transiently, the first included. */
  attempts: number;
  /** The wait before the next try doubles from `first` up to `max`, in milliseconds. */
  backoff: { first: number; max: number };
};

/** How a studio runs its renders. */
export type Options = {
  /** Paid requests in flight at once. */
  concurrency: number;
  retry: Retry;
  /** How long to wait between two looks at a request in progress, in milliseconds. */
  poll: { every: number };
  clock: Clock;
};

export type Overrides = {
  concurrency?: number;
  retry?: { attempts?: number; backoff?: { first?: number; max?: number } };
  poll?: { every?: number };
  clock?: Clock;
};

export const defaults: Options = {
  // What fal allows a new account to run at once.
  concurrency: 2,
  retry: { attempts: 3, backoff: { first: 5_000, max: 60_000 } },
  poll: { every: 3_000 },
  clock: systemClock,
};

export function withDefaults(overrides: Overrides = {}): Options {
  const { retry, poll } = overrides;
  return {
    concurrency: overrides.concurrency ?? defaults.concurrency,
    retry: {
      attempts: retry?.attempts ?? defaults.retry.attempts,
      backoff: {
        first: retry?.backoff?.first ?? defaults.retry.backoff.first,
        max: retry?.backoff?.max ?? defaults.retry.backoff.max,
      },
    },
    poll: { every: poll?.every ?? defaults.poll.every },
    clock: overrides.clock ?? defaults.clock,
  };
}
