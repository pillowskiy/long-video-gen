import { CircleHelp } from 'lucide-react';

import type { Part } from '#shared/api/contract.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { useToast } from '#shared/ui/Toast/index.ts';

import { useResolve } from '../../hooks/useResolve.ts';

/**
 * Asks the person about a request whose outcome is unknown: was it charged? The answer releases its
 * reservation or counts it as spent, and the part can then be made again.
 */
export function ResolveQuestion({
  filmId,
  part,
  label,
}: {
  filmId: string;
  part: Part;
  label: string;
}) {
  const toast = useToast();
  const resolve = useResolve(filmId);

  const answer = (charged: boolean) =>
    resolve.mutate(
      { key: part.key, charged },
      {
        onSuccess: () =>
          toast({
            title: charged ? 'Counted as spent' : 'Reservation released',
            description: `${label} can be made again.`,
          }),
        onError: (error) =>
          toast({ title: 'Not resolved', description: error.message, tone: 'failed' }),
      },
    );

  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-1.5 text-caption font-semibold text-muted">
        <CircleHelp className="size-3.5" />
        Did the provider charge this request? Check its dashboard.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={resolve.isPending} onClick={() => answer(true)}>
          It was charged
        </Button>
        <Button size="sm" disabled={resolve.isPending} onClick={() => answer(false)}>
          It was not charged
        </Button>
      </div>
    </div>
  );
}
