import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { HostStatus } from '@vigia/shared';
import { TimeChart } from '../charts/time-chart.tsx';
import { formatGb } from '../home/format-bytes.ts';
import { ChartCard } from './chart-card.tsx';
import { maxOf } from './series-stats.ts';
import type { HostSeries } from './series-from-points.ts';

const GB = 1024 ** 3;
const HEIGHT = 220;

interface Props {
  host: HostStatus | null;
  series: HostSeries;
  /** Phrase like "in the last 24 hours", for the chart descriptions. */
  period: string;
}

/** The six history charts; each has one scale and a description for screen readers. */
export function ServerCharts({ host, series, period }: Props) {
  const { t, i18n } = useTranslation();
  const num = (value: number | null, digits = 0): string =>
    new Intl.NumberFormat(i18n.language, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value ?? 0);
  const empty = series.times.length === 0;
  const lines = useMemo(
    () => ({
      cpu: [{ label: t('server.charts.cpu.title'), color: 'accent' as const, values: series.cpu }],
      mem: [
        { label: t('server.charts.memory.title'), color: 'accent' as const, values: series.memGb },
      ],
      disk: [
        { label: t('server.charts.disk.title'), color: 'accent' as const, values: series.diskGb },
      ],
      net: [
        { label: t('server.charts.network.rx'), color: 'accent' as const, values: series.rxKb },
        { label: t('server.charts.network.tx'), color: 'text-muted' as const, values: series.txKb },
      ],
      load: [
        { label: t('server.charts.load.title'), color: 'accent' as const, values: series.load1 },
      ],
      temp: [
        {
          label: t('server.charts.temperature.title'),
          color: 'accent' as const,
          values: series.temp,
        },
      ],
    }),
    [series, t],
  );
  const draw = (
    key: keyof typeof lines,
    titleKey: string,
    unit: string,
    ariaParams: Record<string, string>,
    yMax?: number,
  ): ReactNode =>
    empty ? (
      <p>{t('server.charts.noPoints')}</p>
    ) : (
      <TimeChart
        title={t(`server.charts.${titleKey}.title`)}
        series={lines[key]}
        times={series.times}
        {...(yMax === undefined || yMax <= 0 ? {} : { yMax })}
        unit={unit}
        ariaLabel={t(`server.charts.${titleKey}.aria`, { period, ...ariaParams })}
        height={HEIGHT}
      />
    );
  const gbNow = (used: number, total: number) => ({
    used: formatGb(used, i18n.language),
    total: formatGb(total, i18n.language),
  });
  return (
    <>
      <ChartCard
        id="h-cpu"
        title={t('server.charts.cpu.title')}
        now={host ? t('server.charts.cpu.now', { value: num(host.cpuPct) }) : null}
      >
        {draw('cpu', 'cpu', '%', { max: num(maxOf(series.cpu)) }, 100)}
      </ChartCard>
      <ChartCard
        id="h-memory"
        title={t('server.charts.memory.title')}
        now={
          host ? t('server.charts.memory.now', gbNow(host.memUsedBytes, host.memTotalBytes)) : null
        }
      >
        {draw(
          'mem',
          'memory',
          'GB',
          { max: num(maxOf(series.memGb), 1) },
          host ? host.memTotalBytes / GB : undefined,
        )}
      </ChartCard>
      <ChartCard
        id="h-disk"
        title={t('server.charts.disk.title')}
        now={
          host ? t('server.charts.disk.now', gbNow(host.diskUsedBytes, host.diskTotalBytes)) : null
        }
      >
        {draw(
          'disk',
          'disk',
          'GB',
          { max: num(maxOf(series.diskGb), 1) },
          host ? host.diskTotalBytes / GB : undefined,
        )}
      </ChartCard>
      <ChartCard
        id="h-network"
        title={t('server.charts.network.title')}
        now={
          host
            ? t('server.charts.network.now', {
                rx: num(host.netRxBps / 1024),
                tx: num(host.netTxBps / 1024),
              })
            : null
        }
      >
        {draw('net', 'network', 'KB/s', {
          rx: num(maxOf(series.rxKb)),
          tx: num(maxOf(series.txKb)),
        })}
      </ChartCard>
      <ChartCard
        id="h-load"
        title={t('server.charts.load.title')}
        now={host ? t('server.charts.load.now', { value: num(host.load1, 2) }) : null}
      >
        {draw('load', 'load', '', { max: num(maxOf(series.load1), 2) })}
      </ChartCard>
      {series.hasTemp && (
        <ChartCard
          id="h-temperature"
          title={t('server.charts.temperature.title')}
          now={
            host?.tempC == null
              ? null
              : t('server.charts.temperature.now', { value: num(host.tempC) })
          }
        >
          {draw('temp', 'temperature', '°C', { max: num(maxOf(series.temp)) })}
        </ChartCard>
      )}
    </>
  );
}
