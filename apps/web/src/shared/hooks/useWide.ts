import { useSyncExternalStore } from 'react';

// The width at which the layout gains a side panel; Tailwind's `lg`.
const query = '(min-width: 1024px)';

const subscribe = (onChange: () => void) => {
  const media = matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/** Whether the screen is wide enough for a side panel, so a phone gets a bottom sheet instead. */
export const useWide = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches);
