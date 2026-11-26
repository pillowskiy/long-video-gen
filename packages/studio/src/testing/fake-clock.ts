import type { Clock } from '#clock.ts';

/** A clock that moves only when a render waits, so backoffs and polls take no real time. */
export class FakeClock implements Clock {
  #now: number;

  constructor(start = Date.parse('2026-11-25T10:00:00Z')) {
    this.#now = start;
  }

  now(): number {
    return this.#now;
  }

  async sleep(ms: number): Promise<void> {
    this.#now += Math.max(0, ms);
  }
}
