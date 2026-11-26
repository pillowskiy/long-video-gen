import type { Raster } from '#codec.ts';

export type Colour = readonly [number, number, number];

// A 5 x 7 pixel font, row after row, since an ffmpeg may be built without any text filter.
const GLYPHS: Record<string, string> = {
  A: '.###.#...##...#######...##...##...#',
  B: '####.#...##...#####.#...##...#####.',
  C: '.###.#...##....#....#....#...#.###.',
  D: '####.#...##...##...##...##...#####.',
  E: '######....#....####.#....#....#####',
  F: '######....#....####.#....#....#....',
  G: '.###.#...##....#.####...##...#.####',
  H: '#...##...##...#######...##...##...#',
  I: '.###...#....#....#....#....#...###.',
  J: '..###...#....#....#....#.#..#..##..',
  K: '#...##..#.#.#..##...#.#..#..#.#...#',
  L: '#....#....#....#....#....#....#####',
  M: '#...###.###.#.##.#.##...##...##...#',
  N: '#...##...###..##.#.##..###...##...#',
  O: '.###.#...##...##...##...##...#.###.',
  P: '####.#...##...#####.#....#....#....',
  Q: '.###.#...##...##...##.#.##..#..##.#',
  R: '####.#...##...#####.#.#..#..#.#...#',
  S: '.#####....#.....###.....#....#####.',
  T: '#####..#....#....#....#....#....#..',
  U: '#...##...##...##...##...##...#.###.',
  V: '#...##...##...##...##...#.#.#...#..',
  W: '#...##...##...##.#.##.#.##.#.#.#.#.',
  X: '#...##...#.#.#...#...#.#.#...##...#',
  Y: '#...##...#.#.#...#....#....#....#..',
  Z: '#####....#...#...#...#...#....#####',
  '0': '.###.#...##..###.#.###..##...#.###.',
  '1': '..#...##....#....#....#....#...###.',
  '2': '.###.#...#....#...#...#...#...#####',
  '3': '#####...#...#.....#.....##...#.###.',
  '4': '...#...##..#.#.#..#.#####...#....#.',
  '5': '######....####.....#....##...#.###.',
  '6': '..##..#...#....####.#...##...#.###.',
  '7': '#####....#...#...#...#....#....#...',
  '8': '.###.#...##...#.###.#...##...#.###.',
  '9': '.###.#...##...#.####....#...#..##..',
  ' ': '...................................',
  '.': '..............................##...',
  '-': '...............#####...............',
  ':': '......##...##.........##...##......',
  '/': '.........#...#...#...#...#.........',
  '|': '..#....#....#....#....#....#....#..',
  '%': '##...##..#...#...#...#...#..##...##',
};

export function blank(width: number, height: number, colour: Colour): Raster {
  const raster = { width, height, data: new Uint8Array(width * height * 3) };
  fill(raster, 0, 0, width, height, colour);
  return raster;
}

export function fill(
  raster: Raster,
  left: number,
  top: number,
  width: number,
  height: number,
  [red, green, blue]: Colour,
) {
  const from = { x: Math.max(0, left), y: Math.max(0, top) };
  const to = { x: Math.min(raster.width, left + width), y: Math.min(raster.height, top + height) };
  for (let y = from.y; y < to.y; y++) {
    for (let x = from.x; x < to.x; x++) {
      const at = (y * raster.width + x) * 3;
      raster.data[at] = red;
      raster.data[at + 1] = green;
      raster.data[at + 2] = blue;
    }
  }
}

/** Writes text in capitals, two screen pixels to a font pixel; returns where the text ends. */
export function write(raster: Raster, left: number, top: number, text: string, colour: Colour) {
  const scale = 2;
  let x = left;
  for (const character of text.toUpperCase()) {
    const glyph = GLYPHS[character] ?? GLYPHS[' '] ?? '';
    for (let at = 0; at < 35; at++) {
      const lit = glyph[at] === '#';
      if (lit)
        fill(raster, x + (at % 5) * scale, top + Math.floor(at / 5) * scale, scale, scale, colour);
    }
    x += 6 * scale;
  }
  return x;
}

/** Lays the rows of one picture under another of the same width. */
export function stack(above: Raster, below: Raster): Raster {
  const data = new Uint8Array(above.data.length + below.data.length);
  data.set(above.data, 0);
  data.set(below.data, above.data.length);
  return { width: above.width, height: above.height + below.height, data };
}
