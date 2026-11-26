import { RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { FilmHeader } from '#features/films/components/FilmHeader/index.ts';
import { PartBadge } from '#features/parts/components/PartBadge/index.ts';
import { ResolveQuestion } from '#features/parts/components/ResolveQuestion/index.ts';
import { TroubleNote } from '#features/parts/components/TroubleNote/index.ts';
import { actionsFor } from '#features/parts/parts.ts';
import { useRedraft } from '#features/render/hooks/useRender.ts';
import type { FilmBody } from '#shared/api/contract.ts';
import { formatCents, formatUsd, parseUsd } from '#shared/money.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { Card, CardHeader } from '#shared/ui/Card/index.ts';
import { cn } from '#shared/ui/cn.ts';
import { Field } from '#shared/ui/Field/index.ts';
import { MoneyInput } from '#shared/ui/MoneyInput/index.ts';
import { Skeleton } from '#shared/ui/Skeleton/index.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

/** While the writer drafts: its state and price, and what the person can do if it gets stuck. */
export function DraftingView({ film }: { film: FilmBody }) {
  const { id, view } = film;
  const toast = useToast();
  const redraft = useRedraft(id);
  const [budget, setBudget] = useState('0.10');

  const writer = view.parts.find((part) => part.kind === 'writer');
  const actions = writer ? actionsFor(writer, { segments: 0 }) : [];
  const running = view.run.kind === 'running';
  const short = view.run.kind === 'halted' && view.run.reason === 'budget' ? view.run.needs : 0;
  const canRedraft = actions.includes('redraft') || short > 0;
  const amount = parseUsd(budget);

  const again = () => {
    if (!amount) return;
    redraft.mutate(amount, {
      onError: (error) =>
        toast({ title: 'The writer did not start', description: error.message, tone: 'failed' }),
    });
  };

  return (
    <>
      <FilmHeader film={film} />
      <div className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:px-10">
        <div className="flex flex-col gap-3" aria-busy={running}>
          <p className="text-muted">
            {running
              ? 'The writer is drafting the bible and the storyboard. You will read and edit them before anything else is paid for.'
              : 'The writer stopped before the storyboard was drafted.'}
          </p>
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="flex gap-3">
              <Skeleton className={cn('mt-4 h-6 w-10 rounded-full', !running && 'animate-none')} />
              <Card
                className={cn(
                  'flex flex-1 gap-4 p-4',
                  index % 2 === 1 &&
                    'border-dashed border-border-strong bg-transparent shadow-none',
                )}
              >
                {index % 2 === 0 && (
                  <Skeleton
                    className={cn('hidden aspect-video w-40 sm:block', !running && 'animate-none')}
                  />
                )}
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className={cn('h-4 w-24', !running && 'animate-none')} />
                  <Skeleton className={cn('h-4 w-full', !running && 'animate-none')} />
                  <Skeleton className={cn('h-4 w-3/4', !running && 'animate-none')} />
                </div>
              </Card>
            </div>
          ))}
        </div>

        <aside className="flex flex-col gap-4 self-start max-lg:order-first lg:sticky lg:top-6">
          <Card className="flex flex-col gap-4 p-5">
            <CardHeader
              title="The writer"
              description="One structured call that drafts the whole description."
              action={writer && <PartBadge status={writer.status} />}
            />
            <dl className="grid grid-cols-3 gap-3">
              {[
                { label: 'Price', value: formatCents(view.quote.certain) },
                { label: 'Reserved', value: formatUsd(view.reserved) },
                { label: 'Spent', value: formatUsd(view.spent) },
              ].map((figure) => (
                <div key={figure.label}>
                  <dt className="text-caption text-muted">{figure.label}</dt>
                  <dd className="text-heading font-bold tabular-nums">{figure.value}</dd>
                </div>
              ))}
            </dl>

            {writer && <TroubleNote part={writer} />}
            {short > 0 && (
              <p className="text-caption font-medium text-held">
                The draft budget ran out: the writer needs {formatCents(short)} more.
              </p>
            )}
            {writer && actions.includes('resolve') && (
              <ResolveQuestion filmId={id} part={writer} label="The writer" />
            )}
            {canRedraft && (
              <div className="flex items-end gap-2">
                <Field label="Draft budget" className="flex-1">
                  <MoneyInput
                    aria-invalid={amount === undefined}
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                  />
                </Field>
                <Button
                  variant="primary"
                  className="h-10"
                  disabled={!amount || redraft.isPending}
                  onClick={again}
                >
                  <RotateCcw />
                  Redraft
                </Button>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
