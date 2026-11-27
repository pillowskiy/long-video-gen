import { Check, Gauge } from 'lucide-react';

import {
  MenuItem,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '#shared/ui/Popover/index.ts';

import { useMediaValue } from '../../hooks/useMediaValue.ts';
import { RATES, setRate } from '../../media.ts';
import { usePlayer } from '../../providers/player.ts';
import { barControl, barPill } from './bar.ts';

const speed = (rate: number) => `${rate}×`;

/** The speed, from a quarter for looking at a seam to double; `<` and `>` step through it. */
export function SpeedMenu() {
  const { video } = usePlayer();
  const rate = useMediaValue(video, 'ratechange', (element) => element.playbackRate, 1);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Speed: ${speed(rate)} ( < and > )`}
          className={rate === 1 ? barControl : barPill}
        >
          <Gauge />
          {rate !== 1 && <span className="tabular-nums">{speed(rate)}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent look="glass" side="top" align="end" className="w-36">
        <div role="radiogroup" aria-label="Speed" className="flex flex-col">
          {RATES.map((each) => (
            <PopoverClose asChild key={each}>
              <MenuItem
                role="radio"
                aria-checked={each === rate}
                onClick={() => video && setRate(video, each)}
                className="tabular-nums"
              >
                <span className="flex-1">{each === 1 ? 'Normal' : speed(each)}</span>
                {each === rate && <Check />}
              </MenuItem>
            </PopoverClose>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
