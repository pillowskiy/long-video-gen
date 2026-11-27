import { Clapperboard, Palette } from 'lucide-react';

import { formatCents, formatPaysFor, formatUsd } from '#shared/money.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { Field } from '#shared/ui/Field/index.ts';
import { MoneyInput } from '#shared/ui/MoneyInput/index.ts';

import { useRenderSteps } from '../../hooks/useRenderSteps.ts';
import { StepRow } from './StepRow.tsx';

/**
 * Making the film in two steps, without a wizard: draw the look, then make the film. The step
 * done is checked with what it cost; the next one carries its price and the budget it runs under.
 */
export function RenderSteps({
  blocked,
  onStarted,
}: {
  blocked?: string | undefined;
  onStarted?: () => void;
}) {
  const render = useRenderSteps(onStarted);
  const { steps, next } = render;
  const idle = blocked === undefined && !render.running && !render.starting && !!render.budget;

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-5">
        <StepRow
          number={1}
          done={steps.lookDrawn}
          title={
            steps.lookDrawn
              ? `The look is drawn${steps.lookSpent === undefined ? '' : ` · ${formatCents(steps.lookSpent)}`}`
              : 'Draw the look'
          }
          note="The cast, the places and the opening frame. Every part continues from them, so a wrong face found after the film costs the whole film."
        >
          {!steps.lookDrawn && next === 'keyframes' && (
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                className="flex-1"
                disabled={!idle}
                onClick={() => render.render('keyframes')}
              >
                <Palette />
                Draw the look
                {steps.lookPrice !== undefined && ` · ${formatCents(steps.lookPrice)}`}
              </Button>
              <button
                type="button"
                onClick={render.skip}
                className="-my-1 h-8 rounded-full px-3 text-caption max-sm:h-11 text-muted underline-offset-2 hover:bg-surface hover:text-foreground hover:underline"
              >
                skip
              </button>
            </div>
          )}
        </StepRow>

        <StepRow
          number={2}
          done={steps.filmMade}
          title={steps.filmMade ? 'The film is made' : 'Make the film'}
          note={
            steps.filmMade
              ? 'A change to any part is priced with every part after it.'
              : 'Each part continues the one before it, so they are made one after another.'
          }
        >
          {!steps.filmMade && (
            <Button
              variant={next === 'film' ? 'primary' : 'secondary'}
              disabled={next !== 'film' || !idle}
              onClick={() => render.render('film')}
            >
              <Clapperboard />
              Make the film · {formatUsd(steps.filmPrice)}
            </Button>
          )}
          {!steps.filmMade && (
            <p className="text-caption text-subtle tabular-nums">
              {formatPaysFor(steps.filmPaysFor)}
            </p>
          )}
        </StepRow>
      </ol>

      {blocked && <p className="text-caption font-medium text-held">{blocked}</p>}
      {!steps.filmMade && (
        <Field
          label={next === 'keyframes' ? 'Budget for the look' : 'Budget for the film'}
          error={
            render.budget === undefined ? 'Type an amount in dollars, such as 5.50' : undefined
          }
          hint="The render stops before it would spend more."
        >
          <MoneyInput
            aria-invalid={render.budget === undefined}
            value={render.budgetText}
            onChange={(event) => render.setBudget(event.target.value)}
          />
        </Field>
      )}
    </div>
  );
}
