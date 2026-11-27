import type { ProfileCard } from '#shared/api/contract.ts';

/** The longest film the composer offers for now, in seconds. */
export const LONGEST = 300;

/** A length as the person reads it: "50 s", "1 min", "1:15". */
export function formatLength(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;

  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes} min` : `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** A length as the person types it, "75", "75s", "75 s" or "1:15", in whole seconds. */
export function parseLength(text: string): number | undefined {
  const plain = text.trim().toLowerCase();
  const clock = /^(\d+):([0-5]\d)$/.exec(plain);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);

  const seconds = /^(\d+)\s*s?$/.exec(plain);
  return seconds ? Number(seconds[1]) : undefined;
}

/**
 * The lengths a profile offers: whole numbers of the part length it aims at, from the first that
 * reaches its shortest film. The film profile's 45 s at 10 s parts starts at 50 s, five parts.
 */
export function rangeFor(least: number, aim: number): { shortest: number; step: number } {
  return { shortest: Math.ceil(least / aim) * aim, step: aim };
}

/** The length a film is asked at with a profile: what the person asked for, in whole parts of it. */
export const lengthFor = (asked: number, { least, segment }: ProfileCard) =>
  snapLength(asked, least, segment);

/** A length rounded to whole parts, within what the profile offers. */
export function snapLength(seconds: number, least: number, aim: number): number {
  const { shortest } = rangeFor(least, aim);
  const whole = Math.round(seconds / aim) * aim;
  return Math.min(Math.floor(LONGEST / aim) * aim, Math.max(shortest, whole));
}

/** Quick picks across the whole range: its start, then whole minutes up to the longest. */
export function presetsFor(least: number, aim: number): number[] {
  const { shortest } = rangeFor(least, aim);
  const minutes = [60, 120, 180, LONGEST].map((seconds) => snapLength(seconds, least, aim));
  return [...new Set([shortest, ...minutes])].sort((one, other) => one - other);
}

/** How many parts a length makes at the length a profile aims each part at, and how long each is. */
export function partsFor(seconds: number, aim: number): { count: number; each: number } {
  const count = Math.max(1, Math.round(seconds / aim));
  return { count, each: Math.round((seconds / count) * 10) / 10 };
}

/** What is wrong with a typed length, in words; nothing when it can be rounded to whole parts. */
export function problemWith(seconds: number | undefined, least: number): string | undefined {
  if (seconds === undefined) return 'Type seconds, such as 75, 75s or 1:15.';
  if (seconds < least) return `At least ${formatLength(least)} with this profile.`;
  if (seconds > LONGEST) return `Up to ${formatLength(LONGEST)} for now.`;
  return undefined;
}
