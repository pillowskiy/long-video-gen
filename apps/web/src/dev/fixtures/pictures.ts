// Stand-in pictures for the fixtures' assets, drawn as SVG from the asset's name, so every state of
// a film has something to look at without a generator.

type World = { sky: [string, string]; far: string; ground: string; subject: string };

const worlds: Record<string, World> = {
  fox: { sky: ['#f4cfae', '#9fbad6'], far: '#2e4a4c', ground: '#e3ecf2', subject: '#d9622b' },
  boat: { sky: ['#a9b9c8', '#58687a'], far: '#39434f', ground: '#6f7f8f', subject: '#f4f1e8' },
  market: { sky: ['#5b2f2a', '#15131c'], far: '#c9822e', ground: '#2a2a31', subject: '#e8b923' },
};

const sizes = { landscape: [320, 180], portrait: [180, 320], square: [240, 240] } as const;

function draw(world: World, shape: keyof typeof sizes, step: number, portrait: boolean): string {
  const [width, height] = sizes[shape];
  const across = Math.min(0.85, 0.12 + step * 0.15);
  const sun = height * (0.55 - step * 0.07);
  const horizon = height * 0.58;
  const x = width * across;
  const body = Math.min(width, height) * (portrait ? 0.28 : 0.09);
  const y = portrait ? height * 0.55 : horizon + height * 0.16;

  const pines = Array.from({ length: 9 }, (_, index) => {
    const left = (index / 8) * width;
    const tall = height * (0.16 + ((index * 37) % 10) / 60);
    return `M${left - 10} ${horizon} L${left} ${horizon - tall} L${left + 10} ${horizon} Z`;
  }).join(' ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${world.sky[1]}"/><stop offset="1" stop-color="${world.sky[0]}"/></linearGradient>
    <radialGradient id="sun"><stop offset="0" stop-color="#fff6dc"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#sky)"/>
  <circle cx="${width * 0.7}" cy="${sun}" r="${height * 0.32}" fill="url(#sun)"/>
  <path d="${pines}" fill="${world.far}" opacity="${portrait ? 0.35 : 0.8}"/>
  <rect y="${horizon}" width="${width}" height="${height - horizon}" fill="${world.ground}"/>
  <path d="M0 ${horizon + 8} Q${width / 2} ${horizon + 2} ${width} ${horizon + 10}" stroke="#ffffff" stroke-opacity="0.5" fill="none"/>
  <g transform="translate(${portrait ? width / 2 : x} ${y})">
    <ellipse rx="${body * 1.4}" ry="${body * 0.75}" fill="${world.subject}"/>
    <path d="M${body * 0.9} ${-body * 0.4} l${body * 0.35} ${-body * 0.9} l${body * 0.3} ${body * 0.8} Z" fill="${world.subject}"/>
    <ellipse cx="${-body * 1.7}" cy="${body * 0.1}" rx="${body * 0.7}" ry="${body * 0.25}" fill="${world.subject}" opacity="0.85"/>
  </g>
</svg>`;
}

/** A data URL for an asset's name, "<kind>.<world>.<step>.<shape>"; a reference is a portrait. */
export function pictureFor(hash: string): string {
  const [kind = '', worldName = '', stepText = '0', shape = ''] = hash.split('.');
  const world = worlds[worldName];
  const known = shape === 'landscape' || shape === 'portrait' || shape === 'square';
  if (!world || !known) return 'data:,';

  const portrait = kind === 'ref';
  const svg = draw(world, portrait ? 'square' : shape, Number(stepText), portrait);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
