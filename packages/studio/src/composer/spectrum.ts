// Octave bands from 75 Hz to 16 kHz, in Hz: enough to tell a sea bed from a room, a voice from wind.
const EDGES = [75, 150, 300, 600, 1200, 2400, 4800, 9600, 16_000];
const SIZE = 2048;
const QUIET = -90;

/** An in-place radix-2 FFT of `real` and `imaginary`, both of length SIZE. */
function transform(real: Float64Array, imaginary: Float64Array) {
  for (let at = 1, swapped = 0; at < SIZE; at++) {
    let bit = SIZE >> 1;
    for (; swapped & bit; bit >>= 1) swapped ^= bit;
    swapped ^= bit;
    if (at < swapped) {
      [real[at], real[swapped]] = [real[swapped] ?? 0, real[at] ?? 0];
      [imaginary[at], imaginary[swapped]] = [imaginary[swapped] ?? 0, imaginary[at] ?? 0];
    }
  }
  for (let length = 2; length <= SIZE; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    for (let start = 0; start < SIZE; start += length) {
      for (let at = 0; at < length / 2; at++) {
        const cos = Math.cos(angle * at);
        const sin = Math.sin(angle * at);
        const even = start + at;
        const odd = even + length / 2;
        const oddReal = (real[odd] ?? 0) * cos - (imaginary[odd] ?? 0) * sin;
        const oddImaginary = (real[odd] ?? 0) * sin + (imaginary[odd] ?? 0) * cos;
        real[odd] = (real[even] ?? 0) - oddReal;
        imaginary[odd] = (imaginary[even] ?? 0) - oddImaginary;
        real[even] = (real[even] ?? 0) + oddReal;
        imaginary[even] = (imaginary[even] ?? 0) + oddImaginary;
      }
    }
  }
}

/** The sound's level in each octave band of each frame, in dB, never below -90. */
export function bandsOf(samples: Float32Array, rate: number, fps: number, frames: number) {
  const bands = EDGES.slice(1).map((high, index) => ({
    low: Math.round(((EDGES[index] ?? 0) * SIZE) / rate),
    high: Math.min(SIZE / 2, Math.round((high * SIZE) / rate)),
  }));

  return Array.from({ length: frames }, (_, frame) => {
    const from = Math.round((frame / fps) * rate);
    const length = Math.min(SIZE, Math.round(((frame + 1) / fps) * rate) - from);
    const real = new Float64Array(SIZE);
    const imaginary = new Float64Array(SIZE);
    for (let at = 0; at < length; at++) {
      const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * at) / Math.max(1, length - 1));
      real[at] = (samples[from + at] ?? 0) * hann;
    }
    transform(real, imaginary);

    return bands.map(({ low, high }) => {
      let power = 0;
      for (let bin = low; bin < high; bin++)
        power += (real[bin] ?? 0) ** 2 + (imaginary[bin] ?? 0) ** 2;
      const level = 10 * Math.log10(power / Math.max(1, length) + 1e-12);
      return Number(Math.max(QUIET, level).toFixed(1));
    });
  });
}
