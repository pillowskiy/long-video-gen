import type { ProfileCard } from '#shared/api/contract.ts';

/**
 * A profile as a chip names it: its kind, what sets it apart from that kind, and its height,
 * "Film · 768p", "Film · no motion · 768p", "Eval · h3 max · 480p". The full name stays in the menu.
 */
export function labelOf({ name, height }: ProfileCard): string {
  const [kind = name, ...rest] = name.replace(/-\d+p$/, '').split('-');
  const apart = rest
    .join('-')
    .replace('without-motion', 'no motion')
    .replace(/-(image|reference)-to-video/, '')
    .replaceAll('-', ' ');

  return [kind.charAt(0).toUpperCase() + kind.slice(1), apart, `${height}p`]
    .filter(Boolean)
    .join(' · ');
}
