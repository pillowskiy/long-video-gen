import { Plus } from 'lucide-react';

// Common fixes a person asks of a part, each a sentence added to its action, never a rewrite.
const fixes = [
  { label: 'Smoother camera', text: 'The camera moves smoothly, at an even speed.' },
  { label: 'Slower', text: 'Everything moves more slowly.' },
  { label: 'No speech', text: 'No one speaks.' },
];

/** A few chips that each add a common fix to the action. */
export function QuickFixes({ onAdd }: { onAdd: (text: string) => void }) {
  return (
    <div role="group" aria-label="Quick fixes" className="flex flex-wrap gap-1.5">
      {fixes.map((fix) => (
        <button
          key={fix.label}
          type="button"
          onClick={() => onAdd(fix.text)}
          className="flex h-8 items-center gap-1 rounded-full border max-sm:h-11 border-border-strong px-3 text-[13px] font-medium transition-colors hover:bg-surface [&_svg]:size-3.5"
        >
          <Plus />
          {fix.label}
        </button>
      ))}
    </div>
  );
}
