import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  MenuItem,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '../Popover/index.ts';

export type MenuOption<T extends string> = {
  value: T;
  label: string;
  /** Shown under the label in the menu only, to say what the choice means. */
  detail?: string;
  icon?: ReactNode;
};

/** The look a chip shares with the button beside it: a quiet pill as tall as the toolbar. */
export const chipClass =
  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border max-sm:h-11 border-border-strong bg-card px-3 font-medium whitespace-nowrap transition-colors hover:bg-surface [&_svg]:size-4 [&_svg]:shrink-0';

/**
 * A compact chip showing a choice, opening a menu of the choices; sized to what it shows. Choices
 * offered only after the others fold under a quiet line that says why, open while one is chosen.
 */
export function ChipMenu<T extends string>({
  label,
  value,
  options,
  quiet,
  onValueChange,
  disabled = false,
}: {
  label: string;
  value: T | undefined;
  options: MenuOption<T>[];
  quiet?: { label: string; options: MenuOption<T>[] };
  onValueChange: (value: T) => void;
  disabled?: boolean;
}) {
  const later = quiet?.options ?? [];
  const current = [...options, ...later].find((option) => option.value === value);
  const quietChosen = later.some((option) => option.value === value);

  const item = (option: MenuOption<T>) => (
    <PopoverClose asChild key={option.value}>
      <MenuItem
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onValueChange(option.value)}
        className="h-auto min-h-9 items-start py-2"
      >
        {option.icon && <span className="mt-0.5 text-muted">{option.icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{option.label}</span>
          {option.detail && (
            <span className="block text-caption font-normal text-muted">{option.detail}</span>
          )}
        </span>
        {option.value === value && <Check className="mt-0.5" />}
      </MenuItem>
    </PopoverClose>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${current?.label ?? 'none'}`}
          className={chipClass}
        >
          {current?.icon}
          {current?.label ?? label}
          <ChevronDown className="-mr-1 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60">
        <div role="radiogroup" aria-label={label} className="flex flex-col">
          {options.map(item)}
        </div>
        {quiet && later.length > 0 && (
          <details open={quietChosen} className="group/quiet mt-1 border-t border-border pt-1">
            <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-field px-2.5 text-caption text-muted hover:text-foreground max-sm:h-11 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-3.5 transition-transform group-open/quiet:rotate-90" />
              {quiet.label}
            </summary>
            <div role="radiogroup" aria-label={quiet.label} className="flex flex-col">
              {later.map(item)}
            </div>
          </details>
        )}
      </PopoverContent>
    </Popover>
  );
}
