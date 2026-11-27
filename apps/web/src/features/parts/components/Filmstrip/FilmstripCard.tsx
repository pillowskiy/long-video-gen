import { MessageSquare, TriangleAlert, Volume2 } from 'lucide-react';
import type { KeyboardEvent } from 'react';

import type { Segment } from '#shared/api/contract.ts';
import { Avatar } from '#shared/ui/Avatar/index.ts';
import { cn } from '#shared/ui/cn.ts';

import type { Flag } from '../../parts.ts';
import type { Tile } from '../../strip.ts';
import { PartChip } from '../PartChip/index.ts';
import { PartPicture } from '../PartPicture/index.ts';

// A segment's card is as wide as it lasts, so the strip reads like an editor's timeline.
const REM_PER_SECOND = 1.1;
const NARROWEST = 9;

/** One part on the filmstrip: its picture, its id, how long it lasts, who is in it, its flags. */
export function FilmstripCard({
  tile,
  segment,
  cast,
  flags,
  edited,
  selected,
  focusable,
  onSelect,
  onKeyDown,
}: {
  tile: Tile;
  segment: Segment | undefined;
  cast: { id: string; name: string; image: string | undefined }[];
  flags: Flag[];
  edited: boolean;
  selected: boolean;
  focusable: boolean;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const width = segment ? Math.max(NARROWEST, segment.seconds * REM_PER_SECOND) : NARROWEST;

  return (
    <button
      type="button"
      role="option"
      data-part={tile.id}
      aria-selected={selected}
      aria-label={`${tile.label}${segment ? `, ${segment.seconds} s` : ''}: ${tile.caption}`}
      tabIndex={focusable ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      style={{ width: `${width}rem` }}
      className={cn(
        'flex h-full shrink-0 snap-start flex-col gap-2 rounded-card border p-1.5 text-left transition-colors',
        selected ? 'border-foreground/60 bg-surface' : 'border-transparent hover:bg-surface',
      )}
    >
      <PartPicture
        still={tile.still}
        clip={tile.clip}
        status={tile.part?.status}
        inset
        className="h-24 w-full"
      />
      <span className="flex items-center gap-1.5 px-0.5">
        <PartChip label={tile.label} status={tile.part?.status} />
        {segment && (
          <span className="text-caption text-muted tabular-nums">{segment.seconds} s</span>
        )}
        {edited && <span title="Edited" className="size-1.5 rounded-full bg-busy" />}
        {flags.length > 0 && (
          <span
            title={flags.map((flag) => flag.label).join(' · ')}
            className="ml-auto flex items-center gap-1 text-caption font-semibold text-failed"
          >
            <TriangleAlert className="size-3.5" />
            {flags.length}
          </span>
        )}
      </span>
      <span className="line-clamp-2 px-0.5 text-caption text-muted">{tile.caption}</span>
      <span className="mt-auto flex items-center gap-2 px-0.5 text-caption text-subtle">
        <span className="flex -space-x-1.5">
          {cast.map((member) => (
            <Avatar key={member.id} name={member.name} image={member.image} size="xs" stacked />
          ))}
        </span>
        {segment && segment.lines.length > 0 && (
          <span className="flex items-center gap-0.5" title="Lines">
            <MessageSquare className="size-3.5" />
            {segment.lines.length}
          </span>
        )}
        {segment?.sound && (
          <span title={segment.sound}>
            <Volume2 className="size-3.5" />
          </span>
        )}
      </span>
    </button>
  );
}
