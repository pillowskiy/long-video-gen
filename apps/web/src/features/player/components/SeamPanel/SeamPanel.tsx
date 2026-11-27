import { Pause } from 'lucide-react';
import { useState } from 'react';

import { PartChip } from '#features/parts/components/PartChip/index.ts';
import { RemakeDialog } from '#features/parts/components/RemakeDialog/index.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { cn } from '#shared/ui/cn.ts';
import { HelpTip } from '#shared/ui/HelpTip/index.ts';
import { SidePanel } from '#shared/ui/SidePanel/index.ts';

import { usePlayer } from '../../providers/player.ts';
import { formatClock } from '../../timeline.ts';
import { CheckRow } from './CheckRow.tsx';
import { checkWords, judgedAgainst } from './checks.ts';
import { RemakeOffer } from './RemakeOffer.tsx';

/**
 * The seam the person opened: each check as its value against its limit, each explained, so the
 * person sees why it passed or failed; a hold on its frame, to look at it still; and a remake of
 * the part on either side, priced.
 */
export function SeamPanel() {
  const { seams, selectedSeam, selectSeam, holdSeam } = usePlayer();
  const [remaking, setRemaking] = useState<string>();

  const seam = seams.find((each) => each.key === selectedSeam);
  if (!seam) return null;

  const { verdict, before, after } = seam;
  const tone = verdict.ok ? 'made' : 'failed';

  return (
    <SidePanel
      onClose={() => selectSeam(undefined)}
      title={
        <>
          <span className="flex items-center gap-0.5">
            <PartChip label={before.label} status={tone} />
            <span className="text-subtle">|</span>
            <PartChip label={after.label} status={tone} />
          </span>
          <span className={cn('text-body font-semibold', verdict.ok ? 'text-made' : 'text-failed')}>
            {verdict.ok ? 'Seam passed' : 'Seam failed'}
          </span>
        </>
      }
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1 text-caption text-muted tabular-nums">
          Frame {verdict.frame} · {formatClock(seam.time)} · judged against what this film does
          inside its parts
          <HelpTip label="judged against the film">{judgedAgainst}</HelpTip>
        </p>
        <Button size="sm" onClick={() => holdSeam(seam.key)}>
          <Pause />
          Hold here
        </Button>
      </div>
      <table className="w-full">
        <caption className="sr-only">The seam's checks: value against limit</caption>
        <tbody>
          {checkWords.map((words) => (
            <CheckRow key={words.name} words={words} check={verdict.checks[words.name]} />
          ))}
        </tbody>
      </table>
      <div className="grid gap-2">
        <RemakeOffer id={before.id} label={before.label} onOpen={() => setRemaking(before.id)} />
        <RemakeOffer id={after.id} label={after.label} onOpen={() => setRemaking(after.id)} />
      </div>

      <RemakeDialog id={remaking} onClose={() => setRemaking(undefined)} />
    </SidePanel>
  );
}
