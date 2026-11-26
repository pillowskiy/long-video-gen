import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * The part the person opened, kept in the address so a link opens it again. One thing is open at
 * a time, so opening a part closes a seam.
 */
export function useSelectedPart() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('part') ?? undefined;

  const select = useCallback(
    (id: string | undefined) => setParams(id ? { part: id } : {}, { replace: true }),
    [setParams],
  );

  return { selected, select };
}
