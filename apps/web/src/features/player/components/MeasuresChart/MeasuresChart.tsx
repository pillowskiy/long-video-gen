import { useMemo, useRef, useState } from 'react';

import type { Measures } from '#shared/api/contract.ts';
import { cn } from '#shared/ui/cn.ts';

import { useMeasures } from '../../hooks/useMeasures.ts';
import { pathOf, seriesOf } from '../../measures.ts';
import { usePlayer, usePlayhead } from '../../providers/player.ts';
import type { Seam } from '../../timeline.ts';

// Each measure has its own row and scale; one axis would flatten the small ones to a line.
const ROW = 44;
// The seam checks compare half a second on either side.
const HALF_SECOND = 0.5;

const format = (value: number | undefined) =>
  value === undefined ? '—' : Math.abs(value) < 10 ? value.toFixed(2) : value.toFixed(1);

/**
 * The measures behind every verdict, frame by frame, under the debug film: one row per measure,
 * the seams as lines in their verdict's colour, and the playhead. The column on the right reads
 * each measure at the playhead, or wherever the pointer is.
 */
function Chart({
  measures,
  seams,
  time,
  selectedSeam,
  onSeek,
}: {
  measures: Measures;
  seams: Seam[];
  time: number;
  selectedSeam: string | undefined;
  onSeek: (seconds: number) => void;
}) {
  const series = useMemo(() => seriesOf(measures), [measures]);
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number>();

  const { fps } = measures;
  const last = measures.cameraX.length - 1;
  const playhead = Math.min(last, Math.round(time * fps));
  const frame = hover ?? playhead;
  const x = (at: number) => `${(at / last) * 100}%`;

  const frameAt = (event: { clientX: number }) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return 0;

    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    return Math.round(ratio * last);
  };

  return (
    <section aria-label="Measures per frame" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-heading font-bold">Measures per frame</h2>
        <p className="text-caption text-muted tabular-nums">
          {hover === undefined ? 'Playhead' : 'Pointer'} at frame {frame} ·{' '}
          {(frame / fps).toFixed(2)} s
        </p>
      </header>

      <div className="flex gap-3">
        <div className="flex w-24 shrink-0 flex-col gap-2 sm:w-32">
          {series.map((each) => (
            <div key={each.name} className="flex flex-col justify-center" style={{ height: ROW }}>
              <span className="truncate text-caption font-semibold sm:text-body">{each.label}</span>
              <span className="truncate text-[11px] text-subtle" title={each.unit}>
                {each.unit}
              </span>
            </div>
          ))}
        </div>

        <div
          ref={plot}
          className="relative min-w-0 flex-1 cursor-crosshair"
          onPointerMove={(event) => setHover(frameAt(event))}
          onPointerLeave={() => setHover(undefined)}
          onClick={(event) => onSeek(frameAt(event) / fps)}
        >
          <div className="flex flex-col gap-2">
            {series.map((each) => (
              <svg
                key={each.name}
                role="img"
                aria-label={`${each.label} per frame, from ${format(each.low)} to ${format(each.high)} ${each.unit}`}
                viewBox={`0 0 ${last} ${ROW}`}
                preserveAspectRatio="none"
                className="block w-full overflow-visible border-b border-border"
                style={{ height: ROW }}
              >
                <path
                  d={pathOf(each, ROW)}
                  fill="none"
                  stroke="var(--chart)"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            ))}
          </div>

          {seams.map((seam) => {
            const chosen = seam.key === selectedSeam;
            return (
              <span key={seam.key} aria-hidden>
                {chosen && (
                  <span
                    className="absolute inset-y-0 bg-foreground/6"
                    style={{
                      left: x(seam.verdict.frame - HALF_SECOND * fps),
                      width: x(2 * HALF_SECOND * fps),
                    }}
                  />
                )}
                <span
                  className={cn(
                    'absolute inset-y-0 -translate-x-1/2',
                    seam.verdict.ok ? 'bg-made' : 'bg-failed',
                    chosen ? 'w-0.5' : 'w-px opacity-70',
                  )}
                  style={{ left: x(seam.verdict.frame) }}
                />
              </span>
            );
          })}
          <span
            aria-hidden
            className="absolute inset-y-0 w-px -translate-x-1/2 bg-foreground"
            style={{ left: x(playhead) }}
          />
          {hover !== undefined && (
            <span
              aria-hidden
              className="absolute inset-y-0 w-px -translate-x-1/2 bg-subtle"
              style={{ left: x(hover) }}
            />
          )}
        </div>

        <div className="flex w-14 shrink-0 flex-col gap-2 sm:w-16">
          {series.map((each) => (
            <span
              key={each.name}
              className="flex items-center justify-end font-semibold tabular-nums"
              style={{ height: ROW }}
            >
              {format(each.values[frame])}
            </span>
          ))}
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-made" /> seam passed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-failed" /> seam failed
        </span>
        <span>Shaded: the half second on either side that a seam's checks compare.</span>
      </p>
    </section>
  );
}

/** The measures of the film the player shows, once Debug asked for them. */
export function MeasuresChart() {
  const { output, seams, selectedSeam, seek } = usePlayer();
  const playhead = usePlayhead();
  const measures = useMeasures(output.measures?.hash);

  if (!output.measures) return <p className="text-caption text-muted">The film is being judged…</p>;
  if (measures.isError) {
    return <p className="text-caption text-failed">The measures could not be loaded.</p>;
  }
  if (!measures.data) return <p className="text-caption text-muted">Loading the measures…</p>;

  return (
    <Chart
      measures={measures.data}
      seams={seams}
      time={playhead}
      selectedSeam={selectedSeam}
      onSeek={seek}
    />
  );
}
