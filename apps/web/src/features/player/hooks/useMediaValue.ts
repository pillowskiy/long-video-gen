import { useCallback, useSyncExternalStore } from 'react';

/** A value of the video element, kept current by the event that announces its change. */
export function useMediaValue<T extends number | boolean>(
  video: HTMLVideoElement | null,
  event: 'volumechange' | 'ratechange',
  read: (video: HTMLVideoElement) => T,
  fallback: T,
): T {
  const subscribe = useCallback(
    (onChange: () => void) => {
      video?.addEventListener(event, onChange);
      return () => video?.removeEventListener(event, onChange);
    },
    [video, event],
  );

  return useSyncExternalStore(subscribe, () => (video ? read(video) : fallback));
}
