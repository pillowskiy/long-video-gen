import type { Part, PartStatus, PartVerdict } from '#shared/api/contract.ts';
import type { Tone } from '#shared/ui/Badge/index.ts';

export type StatusLook = { label: string; tone: Tone; busy: boolean };

export const statusLooks: Record<PartStatus, StatusLook> = {
  waiting: { label: 'Waiting', tone: 'neutral', busy: false },
  ready: { label: 'Ready', tone: 'outline', busy: false },
  sending: { label: 'Sending', tone: 'busy', busy: true },
  submitted: { label: 'Submitted', tone: 'busy', busy: true },
  made: { label: 'Made', tone: 'made', busy: false },
  failed: { label: 'Failed', tone: 'failed', busy: false },
  unknown: { label: 'Unknown', tone: 'held', busy: false },
};

export type PartAction = 'remake' | 'insert-after' | 'remove' | 'redraft' | 'resolve';

const LOCAL = new Set<Part['kind']>(['frame', 'tail', 'sound', 'film', 'judge', 'debug']);

/**
 * What the person may do with a part. A request in flight is left alone; one whose outcome is
 * unknown is resolved first; any other part can be remade, as a new take or rewritten; a film
 * keeps one segment.
 */
export function actionsFor(part: Part, { segments }: { segments: number }): PartAction[] {
  if (part.status === 'unknown') return ['resolve'];
  if (part.status === 'sending' || part.status === 'submitted') return [];
  if (part.kind === 'writer') return part.status === 'failed' ? ['redraft'] : [];
  // A clip's last frame, tail and sound, the joined film, its judgement and its debug film are
  // local steps, made again by a render.
  if (LOCAL.has(part.kind)) return [];

  if (part.kind !== 'segment') return ['remake'];

  return segments > 1 ? ['remake', 'insert-after', 'remove'] : ['remake', 'insert-after'];
}

export type Trouble = { title: string; reason: string; next: string };

const failures: Record<string, Omit<Trouble, 'reason'>> = {
  refused: {
    title: 'Refused',
    next: 'The provider turned the request down. Rewrite the part, or retake it with a new seed.',
  },
  broken: {
    title: 'Unusable result',
    next: 'The provider answered, but the result could not be used. Retake it.',
  },
  transient: {
    title: 'Failed for now',
    next: 'Nothing was charged. A render tries it again by itself.',
  },
};

/** Why a part is stuck, and what the person can do next; nothing for a part that is not. */
export function troubleOf(part: Part): Trouble | undefined {
  if (part.status === 'unknown') {
    return {
      title: 'Outcome unknown',
      reason: part.reason ?? '',
      next: 'The request may have been accepted. Its price stays reserved until you say whether it was charged; nothing is sent again.',
    };
  }
  if (part.status !== 'failed') return undefined;

  // The view writes a failure as "<kind>: <reason>".
  const [kind = '', ...said] = (part.reason ?? '').split(': ');
  const known = failures[kind];
  const trouble = known
    ? { ...known, reason: said.join(': ') }
    : { title: 'Failed', reason: part.reason ?? '', next: 'Retake or rewrite it.' };

  const writer = part.kind === 'writer' && kind !== 'transient';
  return writer ? { ...trouble, next: 'Draft it again, within a new draft budget.' } : trouble;
}

export type Flag = {
  name: 'skips' | 'doubled' | 'swing' | 'silence';
  label: string;
  limit: string | undefined;
  /** What the flag is called, and what it means in plain words. */
  term: string;
  means: string;
};

const framesIn = (count: number) => `${count} ${count === 1 ? 'frame' : 'frames'}`;

/**
 * What the composer flagged in a part of the joined film: frames it skipped, frames that repeat the
 * one before, a swinging camera, a bed of sound lost.
 */
export function flagsOf(verdict: PartVerdict | undefined): Flag[] {
  if (!verdict) return [];

  const { skips, doubled, swing, silence } = verdict;
  const flags: Flag[] = [];
  if (skips.length > 0) {
    flags.push({
      name: 'skips',
      term: 'skipped frames',
      label: `${framesIn(skips.length)} skipped`,
      limit: undefined,
      means: 'The picture jumps ahead, as if frames were dropped.',
    });
  }
  if (doubled.length > 0) {
    flags.push({
      name: 'doubled',
      term: 'doubled frames',
      label: `${framesIn(doubled.length)} doubled`,
      limit: undefined,
      means: 'Every other frame repeats, so the motion stutters at half rate.',
    });
  }
  if (!swing.ok) {
    flags.push({
      name: 'swing',
      term: 'speed swing',
      label: `Speed swings ${Math.round(swing.value)}%`,
      limit: `${swing.limit}%`,
      means: "The camera's speed rises and falls inside the part instead of holding steady.",
    });
  }
  if (!silence.ok) {
    flags.push({
      name: 'silence',
      term: 'a quiet sound bed',
      label: `Sound bed ${Math.round(silence.value)} dB quieter`,
      limit: `${silence.limit} dB`,
      means: "The part's bed of sound is much quieter than the other parts'.",
    });
  }
  return flags;
}

/**
 * Where a render stands along the film. Each part continues the one before it, so the parts are
 * made in order and one that is stuck holds back every part after it.
 */
export function progressOf(sequence: { label: string; part: Part | undefined }[]): string {
  const busy = sequence.findIndex(
    ({ part }) => part?.status === 'sending' || part?.status === 'submitted',
  );
  const stuck = sequence.findIndex(
    ({ part }) => part?.status === 'failed' || part?.status === 'unknown',
  );
  const at = busy >= 0 ? busy : stuck;
  const current = sequence[at];
  const after = sequence.slice(at + 1).filter(({ part }) => part?.status !== 'made');
  const waiting =
    after.length === 0
      ? ''
      : after.length === 1
        ? `; ${after[0]?.label} waits for it`
        : `; ${after[0]?.label} to ${after.at(-1)?.label} wait for it`;

  if (current && busy >= 0) return `Making ${current.label}${waiting}.`;
  if (current) return `${current.label} needs you${waiting}.`;

  const made = sequence.every(({ part }) => part?.status === 'made');
  return made
    ? 'Every part is made, each continuing the one before it.'
    : 'Made in order: each part continues the one before it.';
}
