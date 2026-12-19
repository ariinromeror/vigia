import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import { useThemePaint } from '../theme/use-theme.ts';
import 'uplot/dist/uPlot.min.css';
import { formatClock, formatValue } from './format.ts';
import { buildOptions, readPalette, type ChartSeries } from './time-chart-options.ts';

export type { ChartSeries };

interface TimeChartProps {
  title: string;
  series: ChartSeries[];
  /** Epoch seconds, one per value. */
  times: number[];
  yMax?: number;
  unit: string;
  ariaLabel: string;
  height: number;
}

interface Hover {
  index: number;
  left: number;
  top: number;
}

export function TimeChart(props: TimeChartProps) {
  const { title, series, times, yMax, unit, ariaLabel, height } = props;
  const plotRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<uPlot | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  // The palette is read when the chart is created: paint again once a theme change has settled.
  const paint = useThemePaint();
  const latest = useRef({ series, times });
  latest.current = { series, times };

  useEffect(() => {
    const host = plotRef.current;
    if (!host) return;
    const palette = readPalette(host, latest.current.series);
    const chart = new uPlot(
      buildOptions({
        series: latest.current.series,
        unit,
        yMax,
        width: host.clientWidth || 300,
        height,
        palette,
        onCursor: (index, left, top) => {
          setHover(index === null ? null : { index, left, top });
        },
      }),
      [latest.current.times, ...latest.current.series.map((item) => item.values)],
      host,
    );
    chartRef.current = chart;
    const observer = new ResizeObserver(() => {
      chart.setSize({ width: host.clientWidth, height });
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      chart.destroy();
      chartRef.current = null;
    };
  }, [unit, yMax, height, series.length, paint]);

  useEffect(() => {
    chartRef.current?.setData([times, ...series.map((item) => item.values)]);
  }, [times, series]);

  const at = hover ? times[hover.index] : undefined;
  return (
    <figure className="time-chart">
      <figcaption className="time-chart-title">{title}</figcaption>
      <div className="time-chart-plot" role="img" aria-label={ariaLabel}>
        <div ref={plotRef} />
        {hover && at !== undefined && (
          <div className="time-chart-tooltip" style={{ left: hover.left, top: hover.top }}>
            <strong>{formatClock(at)}</strong>
            {series.map((item) => (
              <span key={item.label}>
                {item.label}: {formatValue(item.values[hover.index], unit)}
              </span>
            ))}
          </div>
        )}
      </div>
      {series.length > 1 && (
        <p className="time-chart-legend">
          {series.map((item) => (
            <span key={item.label}>
              <i className="time-chart-swatch" style={{ background: `var(--color-${item.color})` }} />
              {item.label}
            </span>
          ))}
        </p>
      )}
    </figure>
  );
}
