import { PartPanel } from '#features/parts/components/PartPanel/index.ts';
import { useFilmStrip } from '#features/parts/hooks/useFilmStrip.ts';
import { useSelectedPart } from '#features/parts/hooks/useSelectedPart.ts';
import { PartFrame } from '#features/player/components/PartFrame/index.ts';
import { SeamPanel } from '#features/player/components/SeamPanel/index.ts';
import { useSelectedSeam } from '#features/player/hooks/useSelectedSeam.ts';
import { FilmSummary } from '#features/render/components/FilmSummary/index.ts';

/**
 * The one card beside the film, following the selection: a part, a seam, or, with nothing
 * selected, where the film stands. With a joined film, a part shows as a frame of the one player.
 */
export function Inspector() {
  const { joined } = useFilmStrip();
  const { selected: part } = useSelectedPart();
  const { selected: seam } = useSelectedSeam();

  if (part) return <PartPanel preview={joined ? <PartFrame id={part} /> : undefined} />;
  if (seam && joined) return <SeamPanel />;
  return <FilmSummary />;
}
