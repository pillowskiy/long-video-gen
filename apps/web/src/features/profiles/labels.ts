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

const purposes: Record<string, string> = {
  film: 'For finished films.',
  eval: 'For comparing models on short films.',
  smoke: 'A small film at the lowest price, to try every step.',
};

/** A model's name as a person reads it: "h3-max-reference-to-video" as "H3 Max, reference to video". */
const modelOf = (name: string) => {
  const [, family = name, kind] =
    /^(.*?)-((?:image|reference)-to-video|extend(?:-video)?)$/.exec(name) ?? [];
  const words = family
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return kind ? `${words}, ${kind.replaceAll('-', ' ')}` : words;
};

/** What a profile is for and how it makes a film, in words, for its menu. */
export function detailOf(card: ProfileCard): string {
  const [kind = card.name] = card.name.split('-');
  const purpose = purposes[kind] ?? '';
  const { opening, segment } = card.models;
  const made =
    opening === segment
      ? `made with ${modelOf(segment)}`
      : `opened by ${modelOf(opening)}; continued by ${modelOf(segment)}`;
  return `${purpose} Parts of about ${card.segment} s, ${made}.`.trim();
}
