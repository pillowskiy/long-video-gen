import { CircleHelp } from 'lucide-react';
import type { ReactNode } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '../Popover/index.ts';

/** A small "?" that explains a term in plain words, opened by a click, a tap or the keyboard. */
export function HelpTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`What is ${label}?`}
          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface hover:text-foreground [&_svg]:size-3.5"
        >
          <CircleHelp />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-64 p-3 text-caption leading-relaxed">
        {children}
      </PopoverContent>
    </Popover>
  );
}
