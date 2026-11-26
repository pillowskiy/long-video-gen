import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/** The seam the person opened, "s4|s5", kept in the address; opening it closes a part. */
export function useSelectedSeam() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('seam') ?? undefined;

  const select = useCallback(
    (seam: string | undefined) => setParams(seam ? { seam } : {}, { replace: true }),
    [setParams],
  );

  return { selected, select };
}
