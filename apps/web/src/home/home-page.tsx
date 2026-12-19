import { useTranslation } from 'react-i18next';
import { useLive } from '../live/use-live.ts';
import { StatusLight } from '../status-light/status-light.tsx';
import { useTrafficLight } from '../status-light/use-traffic-light.ts';
import { AwayCard } from './away-card.tsx';
import { HomeKpis } from './home-kpis.tsx';
import { SummaryCard } from './summary-card.tsx';
import { HomeMemoryChart } from './home-memory-chart.tsx';

export function HomePage() {
  const { t } = useTranslation();
  const { light, lastKnownAt, loading, failed } = useTrafficLight();
  const host = useLive('host').data;
  const apps = useLive('apps').data;
  return (
    <>
      <h1 className="sr-only">{t('home.title')}</h1>
      {light && <StatusLight light={light} lastKnownAt={lastKnownAt} />}
      <AwayCard />
      {loading && (
        <section className="card state" role="status">
          <p>{t('home.loading')}</p>
        </section>
      )}
      {failed && (
        <section className="card state state--error" role="alert">
          <p className="state-title">{t('home.errorTitle')}</p>
          <p>{t('home.errorText')}</p>
        </section>
      )}
      {host ? (
        <HomeKpis host={host} apps={apps} />
      ) : (
        <section className="card state">
          <p className="state-title">{t('home.emptyTitle')}</p>
          <p>{t('home.emptyText')}</p>
        </section>
      )}
      <SummaryCard />
      <HomeMemoryChart host={host} />
    </>
  );
}
