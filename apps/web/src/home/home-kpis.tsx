import { useTranslation } from 'react-i18next';
import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { formatGb } from './format-bytes.ts';

const NBSP = ' ';

export function Kpi({
  label,
  value,
  unit,
  meta,
}: {
  label: string;
  value: string;
  unit?: string;
  meta: string;
}) {
  return (
    <li className="kpi">
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">
        {value}
        {unit && <span className="kpi-unit">{`${NBSP}${unit}`}</span>}
      </span>
      {meta !== '' && <span className="kpi-meta">{meta}</span>}
    </li>
  );
}

/** The live row of KPIs. Every tile has a label and a unit, so none relies on colour. */
export function HomeKpis({ host, apps }: { host: HostStatus; apps: AppsSnapshot | null }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const diskPct = host.diskTotalBytes > 0 ? (host.diskUsedBytes / host.diskTotalBytes) * 100 : 0;
  const running = apps?.apps.filter((app) => app.state === 'running').length;
  return (
    <section aria-labelledby="h-now">
      <h2 className="sr-only" id="h-now">
        {t('home.kpi.now')}
      </h2>
      <ul className="kpis">
        <Kpi label={t('home.kpi.cpu')} value={String(Math.round(host.cpuPct))} unit="%" meta="" />
        <Kpi
          label={t('home.kpi.memory')}
          value={formatGb(host.memUsedBytes, language)}
          unit="GB"
          meta={t('home.kpi.memoryOf', { total: formatGb(host.memTotalBytes, language) })}
        />
        <Kpi
          label={t('home.kpi.disk')}
          value={String(Math.round(diskPct))}
          unit="%"
          meta={t('home.kpi.diskFree', {
            free: formatGb(host.diskTotalBytes - host.diskUsedBytes, language),
          })}
        />
        <Kpi
          label={t('home.kpi.temperature')}
          value={host.tempC === null ? '—' : String(Math.round(host.tempC))}
          {...(host.tempC === null ? {} : { unit: '°C' })}
          meta={host.tempC === null ? t('home.kpi.temperatureNone') : ''}
        />
        <Kpi
          label={t('home.kpi.apps')}
          value={running === undefined ? '—' : String(running)}
          {...(apps ? { unit: t('home.kpi.appsOf', { total: apps.apps.length }) } : {})}
          meta={apps ? '' : t('home.kpi.appsNone')}
        />
      </ul>
    </section>
  );
}
