/** A title as a file name: lower case words joined by hyphens, short enough to read. */
export function slugOf(title: string): string {
  const words = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  let slug = '';
  for (const word of words) {
    const longer = slug ? `${slug}-${word}` : word;
    if (longer.length > 60) break;
    slug = longer;
  }
  return slug || 'film';
}

export type FileKind = 'film' | 'debug' | 'measures';

/** The name a film's file downloads under: "a-fox-crosses-a-frozen-river-0m50s.mp4". */
export function fileNameOf(title: string, seconds: number, kind: FileKind = 'film'): string {
  const whole = Math.round(seconds);
  const length = `${Math.floor(whole / 60)}m${String(whole % 60).padStart(2, '0')}s`;
  const suffix = { film: '.mp4', debug: '-debug.mp4', measures: '-measures.json' }[kind];
  return `${slugOf(title)}-${length}${suffix}`;
}
