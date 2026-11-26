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
          className="flex h-9 items-center gap-1 rounded-control px-2.5 text-[13px] font-semibold text-white/90 transition-colors hover:bg-white/10 [&_svg]:size-[18px]"
        >
          <Gauge />
          {rate !== 1 && <span className="tabular-nums">{speed(rate)}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-36">
        <div role="radiogroup" aria-label="Speed" className="flex flex-col">
          {RATES.map((each) => (
            <PopoverClose asChild key={each}>
              <MenuItem
                role="radio"
                aria-checked={each === rate}
                onClick={() => video && setRate(video, each)}
                className="h-8 tabular-nums"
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
