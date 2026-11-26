import type { Measures } from '#shared/api/contract.ts';

/** One measure of every frame, as a chart draws it: its values and the range it is drawn in. */
export type Series = {
  name: 'camera' | 'subject' | 'change' | 'detail' | 'sound';
  label: string;
  unit: string;
  values: number[];
  low: number;
  high: number;
};

// The measures file writes silence as -90 dB; drawn from there, every sound would look the same.
const QUIET_DB = -60;

function rangeOf(values: number[]): { low: number; high: number } {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return high > low ? { low, high } : { low, high: low + 1 };
}

/**
 * The five measures the person reads under the film: the camera's speed (the length of its
 * velocity), the subject's speed against it, the change of the picture, its detail and the sound.
 * The units are the composer's: speeds in pixels a frame at the width it measures at.
 */
export function seriesOf(measures: Measures): Series[] {
  const speed = measures.cameraX.map((x, frame) => Math.hypot(x, measures.cameraY[frame] ?? 0));
  const sound = measures.sound.map((level) => Math.max(QUIET_DB, level));

  const series: Omit<Series, 'low' | 'high'>[] = [
    { name: 'camera', label: 'Camera speed', unit: 'px a frame', values: speed },
    { name: 'subject', label: 'Subject speed', unit: 'px a frame', values: measures.subject },
    { name: 'change', label: 'Change', unit: 'mean luma step', values: measures.change },
    { name: 'detail', label: 'Detail', unit: 'mean Laplacian', values: measures.detail },
    { name: 'sound', label: 'Sound', unit: 'dB', values: sound },
  ];
  return series.map((each) => ({ ...each, ...rangeOf(each.values) }));
}

/** An SVG path of the values, one unit of x per frame, inside a box `height` tall. */
export function pathOf({ values, low, high }: Series, height: number): string {
  const y = (value: number) => height - ((value - low) / (high - low)) * height;
  return values
    .map((value, frame) => `${frame === 0 ? 'M' : 'L'}${frame} ${y(value).toFixed(2)}`)
    .join(' ');
}
