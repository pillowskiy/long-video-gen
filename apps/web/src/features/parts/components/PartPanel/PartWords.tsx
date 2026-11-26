import type { Element } from '#features/description/edits.ts';
import { Avatar } from '#shared/ui/Avatar/index.ts';

type Cast = { id: string; name: string; image: string | undefined };

/** What a part is, in its own words: the action and its lines, or the frame, and who is in it. */
export function PartWords({ element, cast }: { element: Element; cast: Cast[] }) {
  const byId = new Map(cast.map((member) => [member.id, member]));
  const shows =
    element.kind === 'segment'
      ? element.segment.shows
      : element.kind === 'keyframe'
        ? element.keyframe.shows
        : [];

  return (
    <div className="flex flex-col gap-3">
      {element.kind === 'segment' && (
        <div className="flex flex-col gap-2">
          <p>{element.segment.action}</p>
          {element.segment.lines.map((line, index) => (
            <p key={index} className="flex gap-2">
              <span className="shrink-0 font-semibold">
                {byId.get(line.speaker)?.name ?? line.speaker}
              </span>
              <span className="text-muted italic">“{line.text}”</span>
            </p>
          ))}
          <p className="text-caption text-muted">
            {element.segment.camera} · {element.segment.seconds} s
            {element.segment.sound ? ` · ${element.segment.sound}` : ''}
          </p>
        </div>
      )}
      {element.kind === 'keyframe' && <p>{element.keyframe.description}</p>}
      {element.kind === 'reference' && <p>{element.reference.description}</p>}

      {shows.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {shows.map((id) => (
            <li
              key={id}
              className="flex h-7 items-center gap-1.5 rounded-full bg-surface pr-2.5 pl-0.5 text-caption font-semibold"
            >
              <Avatar name={byId.get(id)?.name ?? id} image={byId.get(id)?.image} size="xs" />
              {byId.get(id)?.name ?? id}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
