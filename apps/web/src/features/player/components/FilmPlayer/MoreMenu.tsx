import { Bug, ChevronFirst, ChevronLast, Download, Ellipsis } from 'lucide-react';

import { fileNameOf } from '#features/films/files.ts';
import { useFilmTitle } from '#features/films/hooks/useFilms.ts';
import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';
import { assetUrl } from '#shared/api/transport.ts';
import {
  MenuItem,
  menuItemClass,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '#shared/ui/Popover/index.ts';

import { usePlayer } from '../../providers/player.ts';
import { barControl } from './bar.ts';

/** On a phone, what the bar has no room for: the seams one by one, Debug and the file. */
export function MoreMenu() {
  const { film, description } = useFilmOnShow();
  const { output, duration, debug, toggleDebug, goToSeam } = usePlayer();
  const title = useFilmTitle(film.id) ?? description.idea.text;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="More" className={`${barControl} sm:hidden`}>
          <Ellipsis />
        </button>
      </PopoverTrigger>
      <PopoverContent look="glass" side="top" align="end" className="w-56">
        <PopoverClose asChild>
          <MenuItem onClick={() => goToSeam(-1)}>
            <ChevronFirst />
            Previous seam
          </MenuItem>
        </PopoverClose>
        <PopoverClose asChild>
          <MenuItem onClick={() => goToSeam(1)}>
            <ChevronLast />
            Next seam
          </MenuItem>
        </PopoverClose>
        <PopoverClose asChild>
          <MenuItem
            role="switch"
            aria-checked={debug}
            disabled={!output.debug}
            onClick={toggleDebug}
          >
            <Bug />
            {debug ? 'Debug off' : 'Debug'}
          </MenuItem>
        </PopoverClose>
        <a
          href={assetUrl(output.asset.hash)}
          download={fileNameOf(title, duration, 'film')}
          className={menuItemClass}
        >
          <Download />
          Download the film
        </a>
      </PopoverContent>
    </Popover>
  );
}
