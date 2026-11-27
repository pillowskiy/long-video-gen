import type { Raster } from '#codec.ts';
import type { PartVerdict, SeamVerdict } from '#film/events.ts';

import { blank, type Colour, fill, stack, write } from './drawing.ts';
import type { Measures } from './measures.ts';

const WHITE: Colour = [235, 235, 235];
const GREY: Colour = [120, 120, 120];
const DARK: Colour = [17, 17, 19];
const BLACK: Colour = [0, 0, 0];
const BLUE: Colour = [110, 170, 255];
const GREEN: Colour = [40, 200, 90];
const RED: Colour = [255, 70, 60];
const YELLOW: Colour = [250, 200, 40];
const PLOT: Colour = [26, 26, 30];
const SHADES: Colour[] = [
  [44, 44, 50],
  [60, 60, 66],
];

const HEIGHT = 276;
const LABEL = 96;
const VALUE = 112;
const PARTS = { top: 36, height: 26 };
const GRAPH = { top: 70, height: 36, gap: 4 };
// A seam is framed from three frames before it to two after, long enough to see at full speed.
const FRAMED = { before: 3, after: 2 };

type Verdicts = { seams: SeamVerdict[]; parts: PartVerdict[] };

const colourOf = (seam: SeamVerdict) => (seam.ok ? GREEN : RED);
const nameOf = (index: number) => `S${index + 1}|S${index + 2}`;

function graphsOf(measures: Measures) {
  const camera = measures.cameraX.map((x, frame) => Math.hypot(x, measures.cameraY[frame] ?? 0));
  return [
    { name: 'CAMERA', unit: ' PX/F', values: camera, digits: 1 },
    { name: 'SUBJECT', unit: ' PX/F', values: measures.subject, digits: 1 },
    { name: 'CHANGE', unit: '', values: measures.change, digits: 1 },
    { name: 'DETAIL', unit: '', values: measures.detail, digits: 1 },
    { name: 'SOUND', unit: ' DB', values: measures.sound, digits: 0 },
  ];
}

/** The part of the panel that stays the same in every frame: the parts, the graphs, the seams. */
function panelOf(width: number, measures: Measures, { seams, parts }: Verdicts) {
  const frames = measures.change.length;
  const plot = { left: LABEL, width: width - LABEL - VALUE };
  const xOf = (frame: number) =>
    plot.left + Math.round((frame / Math.max(1, frames - 1)) * (plot.width - 1));
  const panel = blank(width, HEIGHT, DARK);

  write(panel, 8, PARTS.top + 6, 'PARTS', GREY);
  parts.forEach((part, index) => {
    const span = Math.max(1, xOf(part.end - 1) - xOf(part.start));
    fill(panel, xOf(part.start), PARTS.top, span, PARTS.height, SHADES[index % 2] ?? DARK);
    const swing = `SWING ${part.swing.value.toFixed(0)}%`;
    const text = `S${index + 1} SKIP ${part.skips.length} DBL ${part.doubled.length} ${swing}`;
    write(panel, xOf(part.start) + 4, PARTS.top + 6, text, part.ok ? WHITE : RED);
    for (const skip of part.skips) fill(panel, xOf(skip), PARTS.top, 2, PARTS.height, RED);
    for (const repeat of part.doubled) fill(panel, xOf(repeat), PARTS.top, 1, PARTS.height, YELLOW);
  });

  graphsOf(measures).forEach((graph, index) => {
    const top = GRAPH.top + index * (GRAPH.height + GRAPH.gap);
    fill(panel, plot.left, top, plot.width, GRAPH.height, PLOT);
    write(panel, 8, top + 11, graph.name, GREY);

    const shown = graph.values.slice(1);
    const low = Math.min(...shown);
    const high = Math.max(...shown);
    const yOf = (value: number) =>
      top +
      GRAPH.height -
      2 -
      Math.round(((value - low) / Math.max(1e-6, high - low)) * (GRAPH.height - 4));
    for (let frame = 1; frame < frames; frame++) {
      const from = { x: xOf(frame - 1), y: yOf(graph.values[frame - 1] ?? 0) };
      const to = { x: xOf(frame), y: yOf(graph.values[frame] ?? 0) };
      fill(panel, to.x, Math.min(from.y, to.y), 1, Math.abs(to.y - from.y) + 1, BLUE);
      fill(panel, from.x, to.y, to.x - from.x + 1, 1, BLUE);
    }
  });

  for (const seam of seams) fill(panel, xOf(seam.frame), PARTS.top, 2, HEIGHT - 40, colourOf(seam));
  return { panel, xOf };
}

function checksOf(seam: SeamVerdict, index: number) {
  const { camera, subject, snap, pop, sound, level, texture, detail } = seam.checks;
  const percent = (check: { value: number; limit: number }) =>
    `${check.value.toFixed(0)}/${check.limit.toFixed(0)}%`;
  return [
    `${nameOf(index)}:`,
    `CAM ${percent(camera)}`,
    `SUBJ ${percent(subject)}`,
    `SNAP ${snap.value.toFixed(1)}/${snap.limit.toFixed(1)}`,
    `POP ${pop.value.toFixed(1)}`,
    `DIP ${Math.max(0, sound.value).toFixed(0)}DB`,
    `STEP ${level.value.toFixed(0)}DB`,
    `TEX ${texture.value.toFixed(1)}/${texture.limit.toFixed(1)}`,
    `DETAIL ${detail.value.toFixed(0)}%`,
  ].join(' ');
}

/**
 * The debug film's pictures: every frame of the film with a panel of its measures under it, a
 * playhead on the graphs, and the frames around each seam framed green or red by its verdict.
 */
export async function* debugFrames(
  pictures: AsyncIterable<Raster>,
  measures: Measures,
  verdicts: Verdicts,
): AsyncIterable<Raster> {
  const { seams, parts } = verdicts;
  const graphs = graphsOf(measures);
  const skips = new Set(parts.flatMap((part) => part.skips));
  let drawn: ReturnType<typeof panelOf> | undefined;
  let frame = 0;

  for await (const picture of pictures) {
    drawn ??= panelOf(picture.width, measures, verdicts);
    const { panel, xOf } = drawn;
    const { width, height } = picture;

    const framed = seams.findIndex(
      (seam) => frame >= seam.frame - FRAMED.before && frame <= seam.frame + FRAMED.after,
    );
    const seam = seams[framed];
    if (seam) {
      const colour = colourOf(seam);
      fill(picture, 0, 0, width, 6, colour);
      fill(picture, 0, height - 6, width, 6, colour);
      fill(picture, 0, 0, 6, height, colour);
      fill(picture, width - 6, 0, 6, height, colour);
      fill(picture, 12, 12, 420, 30, BLACK);
      write(picture, 20, 20, `SEAM ${nameOf(framed)} ${seam.ok ? 'OK' : 'FAIL'}`, colour);
    }
    if (skips.has(frame)) {
      fill(picture, width - 160, 12, 148, 30, BLACK);
      write(picture, width - 150, 20, 'SKIPPED', RED);
    }

    const below = { ...panel, data: new Uint8Array(panel.data) };
    const part = parts.findIndex((each) => frame >= each.start && frame < each.end);
    const time = `T ${(frame / measures.fps).toFixed(2)}S`;
    const end = write(below, 8, 10, `S${part + 1} F ${frame} ${time}`, WHITE);
    const nearest = seams.reduce(
      (best, each, index) =>
        Math.abs(each.frame - frame) < Math.abs((seams[best]?.frame ?? Infinity) - frame)
          ? index
          : best,
      0,
    );
    const closest = seams[nearest];
    if (closest) write(below, end + 24, 10, checksOf(closest, nearest), colourOf(closest));

    fill(below, xOf(frame), PARTS.top, 2, HEIGHT - 40, WHITE);
    graphs.forEach((graph, index) => {
      const top = GRAPH.top + index * (GRAPH.height + GRAPH.gap);
      const value = `${(graph.values[frame] ?? 0).toFixed(graph.digits)}${graph.unit}`;
      write(below, width - VALUE + 8, top + 11, value, WHITE);
    });

    yield stack(picture, below);
    frame += 1;
  }
}
