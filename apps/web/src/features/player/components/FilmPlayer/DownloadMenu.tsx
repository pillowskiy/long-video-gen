import { Download } from 'lucide-react';

import { fileNameOf } from '#features/films/files.ts';
import { useFilmTitle } from '#features/films/hooks/useFilms.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { assetUrl } from '#shared/api/transport.ts';
import { Popover, PopoverContent, PopoverTrigger } from '#shared/ui/Popover/index.ts';

import { usePlayer } from '../../providers/player.ts';

const barButton =
  'flex h-9 items-center rounded-control px-2.5 text-white/90 transition-colors hover:bg-white/10 [&_svg]:size-[18px]';
const item =
  'flex h-9 w-full items-center rounded-control px-2.5 font-medium transition-colors hover:bg-surface';

/**
 * Saving the film as a file named after it; with Debug on, the debug film and the measures too.
 * The file keeps its name through the link; the API is asked to name it as well (see the report).
 */
export function DownloadMenu() {
  const { film, description } = useFilmOnShow();
  const { output, duration, debug } = usePlayer();
  const title = useFilmTitle(film.id) ?? description.idea.text;
  const name = (kind: 'film' | 'debug' | 'measures') => fileNameOf(title, duration, kind);

  if (!debug || !output.debug) {
    return (
      <a
        href={assetUrl(output.asset.hash)}
        download={name('film')}
        aria-label="Download the film"
        className={barButton}
      >
        <Download />
      </a>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Download" className={barButton}>
          <Download />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-52">
        <a href={assetUrl(output.asset.hash)} download={name('film')} className={item}>
          The film
        </a>
        <a href={assetUrl(output.debug.hash)} download={name('debug')} className={item}>
          The debug film
        </a>
        {output.measures && (
          <a href={assetUrl(output.measures.hash)} download={name('measures')} className={item}>
            The measures, as JSON
          </a>
        )}
      </PopoverContent>
    </Popover>
  );
}
