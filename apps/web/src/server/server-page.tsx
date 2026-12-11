import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLive } from '../live/use-live.ts';
import { useTrafficLight } from '../status-light/use-traffic-light.ts';
import { ServerEmpty } from './empty-state.tsx';
import { DEFAULT_RANGE, type HostRange } from './host-range.ts';
import { RangeControl } from './range-control.tsx';
import { seriesFromPoints } from './series-from-points.ts';
import { ServerCharts } from './server-charts.tsx';
import { ServerKpis } from './server-kpis.tsx';
import { SilentNotice } from './silent-notice.tsx';
import { useHostCheck } from './use-host-check.ts';
import { useHostHistory } from './use-host-history.ts';
import { useLiveStale } from './use-live-stale.ts';

/** The Servidor screen: live KPIs and the history charts for the chosen period. */
export function ServerPage() {
  const { t } = useTranslation();
  const [range, setRange] = useState<HostRange>(DEFAULT_RANGE);
  const host = useLive('host').data;
  const { light, lastKnownAt } = useTrafficLight();
  const stale = useLiveStale(host);
  const { points, failed } = useHostHistory(range);
  const { check, recheck } = useHostCheck();
  const series = useMemo(() => seriesFromPoints(points ?? []), [points]);
  const silent =
    stale || (light?.reasons.some((reason) => reason.code === 'gatekeeper-silent') ?? false);
  const noData = points !== null && points.length === 0 && host === null;
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('server.title')}</h1>
          <p>{t('server.subtitle')}</p>
        </div>
      </div>
      <RangeControl value={range} onChange={setRange} />
      {silent && (
        <SilentNotice since={lastKnownAt ?? host?.at ?? null} check={check} onCheck={recheck} />
      )}
      {failed && <p role="alert">{t('server.loadError')}</p>}
      {noData ? (
        <ServerEmpty onCheck={recheck} showCheck={!silent} />
      ) : (
        <>
          <ServerKpis host={host} series={series} />
          {points === null && !failed && <p role="status">{t('server.loading')}</p>}
          {points !== null && (
            <ServerCharts host={host} series={series} period={t(`server.range.long.${range}`)} />
          )}
        </>
      )}
    </>
  );
}
