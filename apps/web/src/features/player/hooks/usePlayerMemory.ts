import { useEffect } from 'react';

import { readStored, store } from '#shared/storage.ts';

import { RATES, restore } from '../media.ts';

const KEYS = { volume: 'player.volume', muted: 'player.muted', rate: 'player.rate' };

const kept = (key: string, valid: (value: number) => boolean) => {
  const value = Number(readStored(key) ?? Number.NaN);
  return valid(value) ? value : undefined;
};

/**
 * The volume, the mute and the speed the person left the player at, kept by this browser and given
 * back to the next film; without storage the player starts at full volume and normal speed.
 */
export function usePlayerMemory(video: HTMLVideoElement | null) {
  useEffect(() => {
    if (!video) return;

    restore(video, {
      volume: kept(KEYS.volume, (value) => value >= 0 && value <= 1),
      muted: readStored(KEYS.muted) === 'true',
      rate: kept(KEYS.rate, (value) => RATES.includes(value)),
    });

    const keepVolume = () => {
      store(KEYS.volume, String(video.volume));
      store(KEYS.muted, String(video.muted));
    };
    const keepRate = () => store(KEYS.rate, String(video.playbackRate));
    video.addEventListener('volumechange', keepVolume);
    video.addEventListener('ratechange', keepRate);
    return () => {
      video.removeEventListener('volumechange', keepVolume);
      video.removeEventListener('ratechange', keepRate);
    };
  }, [video]);
}
