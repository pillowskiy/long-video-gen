import type { Profile } from '#models/profile.ts';
import { thresholdDefaults } from '#models/thresholds.ts';
import { fromUsd } from '#money.ts';

/** Stand-in models with round prices: a cent a picture, five cents a second of clip. */
export function testProfile(changes: Partial<Profile> = {}): Profile {
  return {
    name: 'test',
    height: 480,
    least: 1,
    segment: 1,
    motion: 0.5,
    models: {
      writer: {
        name: 'test-writer',
        version: 1,
        operation: 'write',
        price: () => ({ writer: fromUsd(0.001) }),
      },
      reference: {
        name: 'test-sketch',
        version: 1,
        operation: 'draw',
        references: 0,
        price: () => ({ pictures: fromUsd(0.01) }),
      },
      keyframe: {
        name: 'test-edit',
        version: 1,
        operation: 'draw',
        references: 2,
        price: () => ({ pictures: fromUsd(0.01) }),
      },
      segment: {
        name: 'test-clip',
        version: 1,
        operation: 'animate',
        seconds: { min: 0.5, max: 15 },
        heights: [480],
        references: 2,
        continues: { motion: true, sound: true, repeats: 0 },
        price: (request) => ({ video: Math.round(request.seconds * fromUsd(0.05)) }),
      },
    },
    retakes: 0.33,
    thresholds: thresholdDefaults,
    debug: false,
    ...changes,
  };
}
