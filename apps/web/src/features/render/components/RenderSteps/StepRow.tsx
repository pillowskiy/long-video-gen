import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '#shared/ui/cn.ts';

/** One step of making the film: its number, or a check once done, its words, and its action. */
export function StepRow({
  number,
  done,
  title,
  note,
  children,
}: {
  number: number;
  done: boolean;
  title: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-bold [&_svg]:size-3.5',
          done ? 'bg-made-surface text-made' : 'bg-surface-strong text-muted',
        )}
      >
        {done ? <Check /> : number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="font-semibold">{title}</p>
          {note && <p className="text-caption text-muted">{note}</p>}
        </div>
        {children}
      </div>
    </li>
  );
}
