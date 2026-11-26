import type { Run, Stage } from '#shared/api/contract.ts';
import type { Tone } from '#shared/ui/Badge/index.ts';

export type RunState = { label: string; tone: Tone; busy: boolean };

/** What a film is doing, in a word; `finished` is known only where its parts are. */
export function runStateOf(stage: Stage['kind'], run: Run, finished = false): RunState {
  switch (run.kind) {
    case 'running': {
      const label = { draft: 'Drafting', keyframes: 'Keyframes', film: 'Rendering' }[run.until];
      return { label, tone: 'busy', busy: true };
    }
    case 'halted':
      return run.reason === 'budget'
        ? { label: 'Over budget', tone: 'held', busy: false }
        : { label: 'Stopped', tone: 'neutral', busy: false };
    case 'idle':
      if (stage === 'drafting') return { label: 'Draft held', tone: 'held', busy: false };
      if (finished) return { label: 'Finished', tone: 'made', busy: false };
      return { label: 'Described', tone: 'outline', busy: false };
  }
}
