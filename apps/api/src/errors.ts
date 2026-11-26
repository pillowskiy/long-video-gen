import { type Quote, Refusal } from '@long-video/studio';

/** No film was ever started with this id. */
export class NotFound extends Error {
  constructor(what: string) {
    super(`there is no ${what}`);
    this.name = 'NotFound';
  }
}

/** A revision priced on an older version, refused with the price it has now. */
export class StaleRevision extends Refusal {
  readonly quote: Quote;

  constructor(quote: Quote) {
    super('stale');
    this.quote = quote;
  }
}
