import { ArrowUp } from 'lucide-react';

import { formatCents } from '#shared/money.ts';
import { Field } from '#shared/ui/Field/index.ts';
import { MoneyInput } from '#shared/ui/MoneyInput/index.ts';
import { Popover, PopoverContent, PopoverTrigger } from '#shared/ui/Popover/index.ts';

/**
 * The one action of the composer, reading "Draft · up to 10¢". The price is the writer's budget;
 * clicking it opens a small field to change it.
 */
export function DraftButton({
  ready,
  budget,
  amount,
  onBudgetChange,
}: {
  ready: boolean;
  budget: string;
  amount: number | undefined;
  onBudgetChange: (budget: string) => void;
}) {
  return (
    <span className="flex h-8 shrink-0 items-center rounded-full bg-primary pr-1 text-primary-ink">
      <button
        type="submit"
        disabled={!ready}
        className="flex h-full items-center gap-1.5 rounded-full pr-1.5 pl-3.5 font-semibold transition-colors hover:bg-primary-ink/10"
      >
        <ArrowUp className="size-4" />
        Draft
      </button>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Draft budget, up to ${formatCents(amount ?? 0)}; change it`}
            className="h-6 rounded-full px-2 font-medium decoration-dotted underline-offset-2 hover:bg-primary-ink/10 hover:underline"
          >
            · up to {formatCents(amount ?? 0)}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-3">
          <Field
            label="Draft budget"
            hint="What the writer may spend on the draft. It usually costs a few cents."
            error={amount === undefined ? 'Type an amount in dollars, such as 0.10' : undefined}
          >
            <MoneyInput
              aria-invalid={amount === undefined}
              value={budget}
              onChange={(event) => onBudgetChange(event.target.value)}
            />
          </Field>
        </PopoverContent>
      </Popover>
    </span>
  );
}
