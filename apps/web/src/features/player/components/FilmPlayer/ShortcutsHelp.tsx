import { Dialog, DialogContent } from '#shared/ui/Dialog/index.ts';

import { usePlayer } from '../../providers/player.ts';

const shortcuts: [string, string][] = [
  ['Space or K', 'Play or pause'],
  ['J and L', 'Back or forward 10 s'],
  ['← and →', 'Back or forward; on the scrubber, 1 s'],
  [', and .', 'One frame back or forward'],
  ['[ and ]', 'Previous or next seam, playing on'],
  ['< and >', 'Slower or faster'],
  ['D', 'Debug: the debug film and its measures'],
  ['T', 'Theater: the player across the page'],
  ['M', 'Mute'],
  ['F', 'Full screen'],
  ['?', 'These shortcuts'],
];

/** The player's keyboard shortcuts, opened with `?` while the player has focus. */
export function ShortcutsHelp() {
  const { help, setHelp } = usePlayer();

  return (
    <Dialog open={help} onOpenChange={setHelp}>
      <DialogContent title="Keyboard shortcuts" description="While the player has focus.">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {shortcuts.map(([keys, what]) => (
            <div key={keys} className="contents">
              <dt className="font-mono text-[13px] font-semibold whitespace-nowrap">{keys}</dt>
              <dd className="text-muted">{what}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
