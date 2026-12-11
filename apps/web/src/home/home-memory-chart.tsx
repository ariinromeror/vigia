import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { HostStatus } from '@vigia/shared';
import { TimeChart } from '../charts/time-chart.tsx';
import { formatGb } from './format-bytes.ts';
import { useMemoryHistory } from './use-memory-history.ts';

const GB = 1024 ** 3;

/** "Memory in the last 24 h" card, with a link to the Servidor page. */
export function HomeMemoryChart({ host }: { host: HostStatus | null }) {
  const { t, i18n } = useTranslation();
  const { history, failed } = useMemoryHistory();
  const series = useMemo(
    () => [
      {
        label: t('home.memoryChart.series'),
        color: 'accent' as const,
        values: (history?.usedBytes ?? []).map((bytes) => (bytes === null ? null : bytes / GB)),
      },
    ],
    [history, t],
  );
  const total = host ? host.memTotalBytes / GB : undefined;
  const hasData = history !== null && history.times.length > 0;
  return (
    <section className="card chart" aria-labelledby="h-mem">
      <div className="chart-head">
        <h2 className="chart-title" id="h-mem">
          {t('home.memoryChart.title')}
        </h2>
        {host && (
          <p className="chart-now">
            {t('home.memoryChart.now', {
              used: formatGb(host.memUsedBytes, i18n.language),
              total: formatGb(host.memTotalBytes, i18n.language),
            })}
          </p>
        )}
      </div>
      {failed && <p role="alert">{t('home.errorText')}</p>}
      {!failed && history === null && <p role="status">{t('home.loading')}</p>}
      {history !== null && !hasData && <p>{t('home.memoryChart.empty')}</p>}
      {hasData && (
        <TimeChart
          title={t('home.memoryChart.title')}
          series={series}
          times={history.times}
          {...(total === undefined ? {} : { yMax: total })}
          unit="GB"
          ariaLabel={t('home.memoryChart.aria')}
          height={220}
        />
      )}
      <p className="meta">
        {t('home.memoryChart.more')} <Link to="/server">{t('menu.items.server')}</Link>.
      </p>
    </section>
  );
}
