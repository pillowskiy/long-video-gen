import { useSyncExternalStore } from 'react';

import { readStored, store } from '#shared/storage.ts';

const KEY = 'player.theater';

// One choice for the whole page, the player's bar and the page's layout alike, kept by the browser.
let theater = readStored(KEY) === 'true';
const listeners = new Set<() => void>();

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

function toggle() {
  theater = !theater;
  store(KEY, String(theater));
  for (const listener of listeners) listener();
}

/** Theater mode: the player across the whole content, the side column flowing below it. */
export function useTheater(): [boolean, () => void] {
  const on = useSyncExternalStore(subscribe, () => theater);
  return [on, toggle];
}
