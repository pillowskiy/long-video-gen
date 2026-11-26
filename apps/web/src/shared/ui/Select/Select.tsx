import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '../cn.ts';
import { fieldClass } from '../Input/index.ts';

export type Option<T extends string = string> = { value: T; label: string };

const looks = {
  field: cn(fieldClass, 'h-10'),
  chip: 'h-8 rounded-full border border-border-strong bg-transparent pl-3 font-semibold text-foreground hover:bg-surface',
};

/** The platform's select, dressed as a field or as a chip; its menu stays native on every device. */
export function Select<T extends string>({
  value,
  onValueChange,
  options,
  look = 'field',
  className,
  ...props
}: Omit<ComponentProps<'select'>, 'value' | 'onChange'> & {
  value: T;
  onValueChange: (value: T) => void;
  options: Option<T>[];
  look?: keyof typeof looks;
}) {
  const choose = (chosen: string) => {
    const option = options.find((each) => each.value === chosen);
    if (option) onValueChange(option.value);
  };

  return (
    <span className={cn('relative inline-flex', className)}>
      <select
        value={value}
        onChange={(event) => choose(event.target.value)}
        className={cn(looks[look], 'w-full appearance-none pr-8')}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted" />
    </span>
  );
}
