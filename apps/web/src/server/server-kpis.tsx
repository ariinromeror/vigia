import { useTranslation } from 'react-i18next';
import type { HostStatus } from '@vigia/shared';
import { formatGb } from '../home/format-bytes.ts';
import { Kpi } from '../home/home-kpis.tsx';
import { avgOf, maxOf } from './series-stats.ts';
import type { HostSeries } from './series-from-points.ts';
import { formatUptime } from './uptime-format.ts';

const round = (value: number | null): string => (value === null ? '—' : String(Math.round(value)));

/** The live row of KPIs; before the first measurement every tile shows a dash. */
export function ServerKpis({ host, series }: { host: HostStatus | null; series: HostSeries }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  if (!host) {
    const none = t('server.kpi.none');
    return (
      <section aria-labelledby="h-server-now">
        <h2 className="sr-only" id="h-server-now">
          {t('server.kpi.now')}
        </h2>
        <ul className="kpis">
          {['cpu', 'memory', 'disk', 'temperature', 'uptime'].map((key) => (
            <Kpi key={key} label={t(`server.kpi.${key}`)} value="—" meta={none} />
          ))}
        </ul>
      </section>
    );
  }
  const diskPct = host.diskTotalBytes > 0 ? (host.diskUsedBytes / host.diskTotalBytes) * 100 : 0;
  const uptime = formatUptime(host.uptimeS);
  const tempMax = maxOf(series.temp);
  const startedAt = new Date(Date.parse(host.at) - host.uptimeS * 1000);
  return (
    <section aria-labelledby="h-server-now">
      <h2 className="sr-only" id="h-server-now">
        {t('server.kpi.now')}
      </h2>
      <ul className="kpis">
        <Kpi
          label={t('server.kpi.cpu')}
          value={round(host.cpuPct)}
          unit="%"
          meta={
            series.cpu.length === 0
              ? ''
              : t('server.kpi.cpuStats', {
                  avg: round(avgOf(series.cpu)),
                  max: round(maxOf(series.cpu)),
                })
          }
        />
        <Kpi
          label={t('server.kpi.memory')}
          value={formatGb(host.memUsedBytes, language)}
          unit="GB"
          meta={t('server.kpi.memoryOf', { total: formatGb(host.memTotalBytes, language) })}
        />
        <Kpi
          label={t('server.kpi.disk')}
          value={round(diskPct)}
          unit="%"
          meta={t('server.kpi.diskOf', {
            used: formatGb(host.diskUsedBytes, language),
            total: formatGb(host.diskTotalBytes, language),
          })}
        />
        <Kpi
          label={t('server.kpi.temperature')}
          value={round(host.tempC)}
          {...(host.tempC === null ? {} : { unit: '°C' })}
          meta={
            host.tempC === null
              ? t('server.kpi.temperatureNone')
              : tempMax === null
                ? ''
                : t('server.kpi.temperatureMax', { max: round(tempMax) })
          }
        />
        <Kpi
          label={t('server.kpi.uptime')}
          value={String(uptime.count)}
          unit={t(`server.kpi.${uptime.unit}`, { count: uptime.count })}
          meta={
            Number.isNaN(startedAt.getTime())
              ? ''
              : t('server.kpi.uptimeSince', {
                  date: startedAt.toLocaleDateString(language, { day: 'numeric', month: 'long' }),
                })
          }
        />
      </ul>
    </section>
  );
}
