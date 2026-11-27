import { useSyncExternalStore } from 'react';

// The films whose stream is down, as the transport reports it: between the API going away and the
// stream opening again, what the page shows may be old.
const away = new Set<string>();
const listeners = new Set<() => void>();

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

/** Notes whether a film's stream is open, as its transport reports. */
export function setLinked(id: string, open: boolean) {
  const changed = open ? away.delete(id) : !away.has(id) && Boolean(away.add(id));
  if (changed) for (const listener of listeners) listener();
}

/** Whether a film's stream is open, so what the page shows of it is current. */
export const useLinked = (id: string) => useSyncExternalStore(subscribe, () => !away.has(id));
