import { useFilmOnShow } from '#features/films/providers/film-on-show.ts';

import { useFilmStrip } from '../../hooks/useFilmStrip.ts';
import { useSelectedPart } from '../../hooks/useSelectedPart.ts';
import { flagsOf, progressOf } from '../../parts.ts';
import { CastStrip } from '../CastStrip/index.ts';
import { Filmstrip } from '../Filmstrip/index.ts';

/** The film's parts in the order they are made, what the composer flagged, and its cast. */
export function FilmParts() {
  const { description } = useFilmOnShow();
  const { sequence, references, joined } = useFilmStrip();
  const { selected, select } = useSelectedPart();

  const segments = description.storyboard.segments;
  const flags = new Map(
    joined?.parts.map((verdict, index) => [segments[index]?.id ?? '', flagsOf(verdict)]),
  );
  const images = new Map(references.map((tile) => [tile.id, tile.poster]));
  const toggle = (id: string) => select(id === selected ? undefined : id);

  return (
    <div className="flex flex-col gap-10 px-4 sm:px-0">
      <section className="flex flex-col gap-3">
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-caption font-semibold tracking-wide text-muted uppercase">Parts</h2>
          <p className="text-caption text-muted">{progressOf(sequence)}</p>
        </header>
        <Filmstrip
          label="Parts in the order they are made"
          tiles={sequence}
          description={description}
          images={images}
          flags={flags}
          selected={selected}
          onSelect={toggle}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-caption font-semibold tracking-wide text-muted uppercase">
          Cast and places
        </h2>
        <CastStrip tiles={references} selected={selected} onSelect={toggle} />
      </section>
    </div>
  );
}
