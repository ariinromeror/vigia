import type uPlot from 'uplot';
import { formatClock, formatValue } from './format.ts';

/** Each one is the token `--color-<name>` of design/tokens.css. */
export const SERIES_COLORS = ['accent', 'text-muted', 'ok', 'warn', 'bad'] as const;
export type SeriesColor = (typeof SERIES_COLORS)[number];

export interface ChartSeries {
  label: string;
  color: SeriesColor;
  values: (number | null)[];
}

export interface ChartPalette {
  text: string;
  grid: string;
  fontMono: string;
  series: string[];
}

/** Reads the chart colours from the CSS variables of `element`, so light and dark both work. */
export function readPalette(element: Element, series: ChartSeries[]): ChartPalette {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    text: read('--color-text-muted'),
    grid: read('--color-border'),
    fontMono: read('--font-mono'),
    series: series.map((item) => read(`--color-${item.color}`)),
  };
}

interface BuildInput {
  series: ChartSeries[];
  unit: string;
  yMax: number | undefined;
  width: number;
  height: number;
  palette: ChartPalette;
  onCursor: (index: number | null, left: number, top: number) => void;
}

/** uPlot options: 2 px first line (1.5 px for the rest), quiet grid, no built-in legend. */
export function buildOptions(input: BuildInput): uPlot.Options {
  const { palette, unit } = input;
  const font = `12px ${palette.fontMono}`;
  const axis = {
    stroke: palette.text,
    font,
    grid: { stroke: palette.grid, width: 1 },
    ticks: { show: false },
  };
  return {
    width: input.width,
    height: input.height,
    legend: { show: false },
    cursor: { points: { size: 10, width: 2 }, drag: { x: false, y: false } },
    scales: { y: { range: [0, input.yMax ?? null] as uPlot.Scale.Range } },
    axes: [
      { ...axis, values: (_u, ticks) => ticks.map((tick) => formatClock(tick)) },
      { ...axis, size: 76, values: (_u, ticks) => ticks.map((tick) => formatValue(tick, unit)) },
    ],
    series: [
      {},
      ...input.series.map((item, index) => ({
        label: item.label,
        stroke: palette.series[index] ?? palette.text,
        width: index === 0 ? 2 : 1.5,
        spanGaps: false,
        points: { show: false },
      })),
    ],
    hooks: {
      setCursor: [
        (u) => {
          const index = u.cursor.idx ?? null;
          input.onCursor(index, u.cursor.left ?? 0, u.cursor.top ?? 0);
        },
      ],
    },
  };
}
