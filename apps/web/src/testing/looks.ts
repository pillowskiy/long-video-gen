import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Reads a look, a string of utility classes, for the colours it paints in each state, resolved from
// the theme's own tokens, so a test can measure a fill against its ink without a browser.

export type Theme = 'light' | 'dark';
export type Colour = { r: number; g: number; b: number; a: number };
type Part = 'fill' | 'ink';
type Paint = { state: string; part: Part; name: string; alpha: number; utility: string };

const theme = readFileSync(join(import.meta.dirname, '../shared/ui/theme.css'), 'utf8');

function parse(value: string): Colour | undefined {
  const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16);
    return { r: channel(0), g: channel(2), b: channel(4), a: 1 };
  }

  const rgb = value.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/);
  if (rgb)
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: Number(rgb[4] ?? 1) };
  return undefined;
}

function tokens(block: RegExp): Map<string, Colour> {
  const found = new Map<string, Colour>();
  const body = theme.match(block)?.[1] ?? '';
  for (const [, name = '', value = ''] of body.matchAll(/--([a-z-]+):\s*([^;]+);/g)) {
    const colour = parse(value.trim());
    if (colour) found.set(name, colour);
  }
  return found;
}

const palette: [string, Colour][] = [
  ['white', { r: 255, g: 255, b: 255, a: 1 }],
  ['black', { r: 0, g: 0, b: 0, a: 1 }],
  ['transparent', { r: 0, g: 0, b: 0, a: 0 }],
];
const light = new Map([...palette, ...tokens(/^:root \{([^}]*)\}/m)]);
const themes: Record<Theme, Map<string, Colour>> = {
  light,
  dark: new Map([...light, ...tokens(/^\[data-theme='dark'\] \{([^}]*)\}/m)]),
};

// A class's state is what comes before its last colon outside brackets, as in `[&_svg]:size-4`.
function split(utility: string): { state: string; base: string } {
  let depth = 0;
  let cut = -1;
  [...utility].forEach((char, index) => {
    if (char === '[') depth += 1;
    if (char === ']') depth -= 1;
    if (char === ':' && depth === 0) cut = index;
  });
  return { state: utility.slice(0, Math.max(cut, 0)), base: utility.slice(cut + 1) };
}

/** Every fill and ink a look paints, with the state it paints it in: '' at rest, 'hover', ... */
export function paints(look: string): Paint[] {
  return look
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((utility) => {
      const { state, base } = split(utility);
      const [, kind, name = '', alpha = '100'] =
        base.match(/^(bg|text)-([a-z-]+?)(?:\/(\d+))?$/) ?? [];
      const known = themes.light.has(name);
      if (!kind || !known) return [];
      const part: Part = kind === 'bg' ? 'fill' : 'ink';
      return [{ state, part, name, alpha: Number(alpha) / 100, utility }];
    });
}

/** Classes that paint the same part in the same state: the stylesheet's order picks one, not ours. */
export function clashes(look: string): string[] {
  const seen = new Map<string, string[]>();
  for (const paint of paints(look)) {
    const key = `${paint.state || 'rest'} ${paint.part}`;
    seen.set(key, [...(seen.get(key) ?? []), paint.utility]);
  }
  return [...seen]
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => `${key}: ${list.join(' vs ')}`);
}

/** The colour of a theme's token, or of a named colour. */
export function colour(name: string, on: Theme, alpha = 1): Colour {
  const found = themes[on].get(name);
  if (!found) throw new Error(`no colour named ${name}`);
  return { ...found, a: found.a * alpha };
}

/** A look's fill and ink in a state, each the one it has at rest unless the state sets its own. */
export function colours(look: string, state: string, on: Theme) {
  const all = paints(look);
  const pick = (part: Part) =>
    all.find((paint) => paint.part === part && paint.state === state) ??
    all.find((paint) => paint.part === part && paint.state === '');
  const resolve = (paint: Paint | undefined) => paint && colour(paint.name, on, paint.alpha);
  return { fill: resolve(pick('fill')), ink: resolve(pick('ink')) };
}

/** A colour laid over another; what lies beneath is opaque. */
export function over(top: Colour | undefined, beneath: Colour): Colour {
  if (!top) return beneath;
  const mix = (a: number, b: number) => a * top.a + b * (1 - top.a);
  return { r: mix(top.r, beneath.r), g: mix(top.g, beneath.g), b: mix(top.b, beneath.b), a: 1 };
}

const luminance = ({ r, g, b }: Colour) => {
  const [red = 0, green = 0, blue = 0] = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG's contrast ratio of an ink laid on an opaque fill, from 1, the same, to 21. */
export function contrast(ink: Colour, fill: Colour): number {
  const [high = 0, low = 0] = [luminance(over(ink, fill)), luminance(fill)].sort((x, y) => y - x);
  return Math.round(((high + 0.05) / (low + 0.05)) * 100) / 100;
}
