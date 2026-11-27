import { useCallback, useSyncExternalStore } from 'react';

type MediaEvent = 'volumechange' | 'ratechange' | 'play' | 'pause' | 'seeked' | 'emptied';

/** A value of the video element, kept current by the events that announce its change. */
export function useMediaValue<T extends number | boolean>(
  video: HTMLVideoElement | null,
  events: MediaEvent | MediaEvent[],
  read: (video: HTMLVideoElement) => T,
  fallback: T,
): T {
  const names = Array.isArray(events) ? events.join(' ') : events;
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = names.split(' ');
      for (const name of list) video?.addEventListener(name, onChange);
      return () => {
        for (const name of list) video?.removeEventListener(name, onChange);
      };
    },
    [video, names],
  );

  return useSyncExternalStore(subscribe, () => (video ? read(video) : fallback));
}
