import { Check as Passed, X as Failed } from 'lucide-react';

import type { Check } from '#shared/api/contract.ts';
import { cn } from '#shared/ui/cn.ts';
import { HelpTip } from '#shared/ui/HelpTip/index.ts';

import { type CheckWords, withUnit } from './checks.ts';

/** One check of a seam: whether it passed, its name and what it means, its value against its limit. */
export function CheckRow({ words, check }: { words: CheckWords; check: Check }) {
  return (
    <tr className={cn('border-b border-border last:border-0', !check.ok && 'text-failed')}>
      <td className="py-2 pr-2">
        <span className="flex items-center gap-1.5 font-medium">
          {check.ok ? (
            <Passed className="size-3.5 shrink-0 text-made" aria-label="passed" />
          ) : (
            <Failed className="size-3.5 shrink-0" aria-label="failed" />
          )}
          {words.label}
          <HelpTip label={words.label}>{words.means}</HelpTip>
        </span>
      </td>
      <td className="py-2 text-right font-semibold whitespace-nowrap tabular-nums">
        {withUnit(check.value, words.unit)}
      </td>
      <td className="py-2 pl-1.5 text-right whitespace-nowrap text-muted tabular-nums">
        / {withUnit(check.limit, words.unit)}
      </td>
    </tr>
  );
}
