import { ChevronDown, Timer } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

import type { Micros } from '#shared/api/contract.ts';
import { formatUsd } from '#shared/money.ts';
import { chipClass } from '#shared/ui/ChipMenu/index.ts';
import { cn } from '#shared/ui/cn.ts';
import { Popover, PopoverContent, PopoverTrigger } from '#shared/ui/Popover/index.ts';

import {
  formatLength,
  LONGEST,
  parseLength,
  partsFor,
  presetsFor,
  problemWith,
  rangeFor,
  snapLength,
} from '../../length.ts';

// The slider's thumb is 1rem wide, so a value sits half a thumb in from either end of the track.
const at = (share: number) => `calc(0.5rem + ${share} * (100% - 1rem))`;

/**
 * The film's length in whole parts of the length the profile aims each part at: a slider that
 * snaps to them, ticks under its quick picks, and a field that takes "75", "75s" or "1:15" and
 * shows how it rounds, with what its parts would cost. Arrows move a part; with shift, a minute.
 */
export function LengthChip({
  seconds,
  least,
  aim,
  perSecond,
  onChange,
}: {
  seconds: number;
  least: number;
  aim: number;
  perSecond: Micros | undefined;
  onChange: (seconds: number) => void;
}) {
  const [typed, setTyped] = useState<string>();
  const { shortest, step } = rangeFor(least, aim);
  const longest = snapLength(LONGEST, least, aim);
  const presets = presetsFor(least, aim);
  const share = (value: number) => (value - shortest) / (longest - shortest);

  const asked = typed === undefined ? seconds : parseLength(typed);
  const problem = problemWith(asked, least);
  const parts = partsFor(seconds, aim);
  const rounded = asked !== undefined && asked !== seconds && !problem;

  const choose = (next: number) => {
    setTyped(undefined);
    onChange(snapLength(next, least, aim));
  };
  const type = (text: string) => {
    setTyped(text);
    const next = parseLength(text);
    if (next !== undefined && !problemWith(next, least)) onChange(snapLength(next, least, aim));
  };
  const nudge = (event: KeyboardEvent) => {
    const minute = { ArrowRight: 60, ArrowUp: 60, ArrowLeft: -60, ArrowDown: -60 }[event.key];
    if (!event.shiftKey || minute === undefined) return;

    event.preventDefault();
    choose(seconds + minute);
  };

  return (
    <Popover onOpenChange={() => setTyped(undefined)}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Length: ${formatLength(seconds)}`} className={chipClass}>
          <Timer />
          {formatLength(seconds)}
          <ChevronDown className="-mr-1 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-caption font-semibold text-muted">Length</span>
          <input
            aria-label="Length, in seconds or minutes and seconds"
            aria-invalid={problem !== undefined}
            value={typed ?? formatLength(seconds)}
            onChange={(event) => type(event.target.value)}
            onBlur={() => setTyped(undefined)}
            className="w-24 rounded-field bg-transparent px-1 text-right text-title font-bold tabular-nums outline-none hover:bg-surface focus:bg-surface aria-invalid:text-failed"
          />
        </div>

        <div className="relative pb-3">
          <input
            type="range"
            aria-label="Length"
            aria-valuetext={`${formatLength(seconds)}, ${parts.count} parts`}
            min={shortest}
            max={longest}
            step={step}
            value={seconds}
            onChange={(event) => choose(event.target.valueAsNumber)}
            onKeyDown={nudge}
            className="length-slider w-full"
          />
          {presets.map((preset) => (
            <span
              key={preset}
              aria-hidden
              className="absolute bottom-0 h-2 w-px -translate-x-1/2 bg-border-strong"
              style={{ left: at(share(preset)) }}
            />
          ))}
        </div>

        <div className="flex gap-1">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={preset === seconds}
              onClick={() => choose(preset)}
              className={cn(
                'h-7 flex-1 rounded-full border text-[13px] max-sm:h-11 font-semibold whitespace-nowrap transition-colors',
                preset === seconds
                  ? 'border-transparent bg-foreground text-background'
                  : 'border-border-strong text-muted hover:text-foreground',
              )}
            >
              {formatLength(preset)}
            </button>
          ))}
        </div>

        <p className={cn('text-caption', problem ? 'text-failed' : 'text-muted')}>
          {problem ??
            (rounded && asked !== undefined
              ? `${formatLength(asked)} → ${formatLength(seconds)}, ${parts.count} parts of ${parts.each} s.`
              : `${parts.count} parts of ${parts.each} s, each continuing the one before.`)}{' '}
          {!problem &&
            (perSecond === undefined
              ? 'Priced once the storyboard is drafted.'
              : `Its parts cost about ${formatUsd(perSecond * seconds)}, priced exactly once the storyboard is drafted.`)}
        </p>
      </PopoverContent>
    </Popover>
  );
}
