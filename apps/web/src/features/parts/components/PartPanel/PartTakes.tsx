import { cn } from '#shared/ui/cn.ts';

/** The takes made of a part; the one selected is filled, an earlier one is a click away. */
export function PartTakes({ take, onSelect }: { take: number; onSelect: (take: number) => void }) {
  if (take === 0) return null;

  return (
    <div role="group" aria-label="Takes" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-caption font-semibold text-muted">Takes</span>
      {Array.from({ length: take + 1 }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-pressed={index === take}
          aria-label={`Take ${index + 1}`}
          disabled={index === take}
          onClick={() => onSelect(index)}
          className={cn(
            'h-7 min-w-7 rounded-full border px-2.5 max-sm:h-11 max-sm:min-w-11 text-[13px] font-semibold transition-colors',
            index === take
              ? 'border-transparent bg-foreground text-background'
              : 'border-border-strong text-muted hover:text-foreground',
          )}
        >
          {index + 1}
        </button>
      ))}
    </div>
  );
}
