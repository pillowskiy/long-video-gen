import { replaceTransport } from '#shared/api/transport.ts';

import { fixtureTransport } from './server.ts';

const KEY = 'fixtures';

/**
 * Serves the design fixtures instead of the API when the page is opened with `?fixtures`, until
 * `?fixtures=off`; the choice lasts for the browser tab, so links within the app keep it.
 */
export function installIfAsked() {
  const asked = new URLSearchParams(location.search).get(KEY);
  if (asked !== null) sessionStorage.setItem(KEY, asked === 'off' ? 'off' : 'on');

  const wanted = sessionStorage.getItem(KEY) === 'on';
  if (wanted) replaceTransport(fixtureTransport());
}
