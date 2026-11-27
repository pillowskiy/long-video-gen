import { cn } from '#shared/ui/cn.ts';

/** The takes made of a part and the one selected, filled; another made take is a click away. */
export function PartTakes({
  takes,
  take,
  onSelect,
}: {
  takes: number[];
  take: number;
  onSelect: (take: number) => void;
}) {
  const shown = [...new Set([...takes, take])].sort((one, other) => one - other);
  if (shown.length < 2) return null;

  return (
    <div role="group" aria-label="Takes" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-caption font-semibold text-muted">Takes</span>
      {shown.map((index) => (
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
