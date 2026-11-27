import { RectangleHorizontal, RectangleVertical, Square } from 'lucide-react';
import type { FormEvent } from 'react';

import { detailOf, labelOf } from '#features/profiles/labels.ts';
import type { Aspect } from '#shared/api/contract.ts';
import { ChipMenu, type MenuOption } from '#shared/ui/ChipMenu/index.ts';

import { useNewFilm } from '../../hooks/useNewFilm.ts';
import { leastOf } from '../../length.ts';
import { DraftButton } from './DraftButton.tsx';
import { LengthChip } from './LengthChip.tsx';

const aspects: MenuOption<Aspect>[] = [
  { value: '16:9', label: '16:9', detail: 'Landscape', icon: <RectangleHorizontal /> },
  { value: '9:16', label: '9:16', detail: 'Portrait, for phones', icon: <RectangleVertical /> },
  { value: '1:1', label: '1:1', detail: 'Square', icon: <Square /> },
];

/** A prompt box: the idea, then one toolbar of compact choices and the action that starts it. */
export function NewFilmForm() {
  const form = useNewFilm();
  const profiles = form.profiles.map((profile): MenuOption<string> => ({
    value: profile.name,
    label: labelOf(profile),
    detail: detailOf(profile),
  }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.start();
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-panel border border-border bg-card p-4 shadow-card"
    >
      <textarea
        aria-label="Idea"
        aria-invalid={form.issues.has('idea.text')}
        value={form.text}
        onChange={(event) => form.setText(event.target.value)}
        placeholder="Describe the film: a red fox crosses a frozen river at dawn and reaches the pines…"
        className="field-sizing-content min-h-24 resize-none bg-transparent px-1 text-[15px] leading-relaxed outline-none placeholder:text-subtle focus-visible:outline-none"
      />
      {form.issues.size > 0 && (
        <ul className="px-1 text-caption text-failed">
          {[...form.issues].map(([path, message]) => (
            <li key={path}>{message}</li>
          ))}
        </ul>
      )}

      {/* On a phone the chips wrap, every one in reach, and the action takes a row of its own. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <LengthChip
            seconds={form.seconds}
            least={form.card ? leastOf(form.card) : 1}
            aim={form.card?.segment ?? 1}
            onChange={form.setSeconds}
          />
          <ChipMenu
            label="Frame"
            value={form.aspect}
            options={aspects}
            onValueChange={form.setAspect}
          />
          <ChipMenu
            label="Profile"
            value={form.profile}
            options={profiles}
            disabled={profiles.length === 0}
            onValueChange={form.setProfile}
          />
        </div>
        <DraftButton
          ready={form.ready}
          budget={form.budget}
          amount={form.draftBudget}
          onBudgetChange={form.setBudget}
        />
      </div>
    </form>
  );
}
