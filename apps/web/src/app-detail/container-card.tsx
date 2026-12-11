import { useTranslation } from 'react-i18next';
import type { AppInfo } from '@vigia/shared';
import { formatMemory } from '../apps/format-memory.ts';

/** Current figures of a container. No charts: Vigía keeps no per-app history yet. */
export function ContainerCard({ app }: { app: AppInfo }) {
  const { t, i18n } = useTranslation();
  const none = t('apps.none');
  const running = app.state === 'running';
  const since =
    running && app.startedAt !== null
      ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(
          new Date(app.startedAt),
        )
      : none;
  return (
    <section className="card" aria-labelledby="h-container">
      <h2 className="chart-title" id="h-container">
        {t('appDetail.container.title')}
      </h2>
      <dl className="facts">
        <div className="fact-wide">
          <dt>{t('appDetail.container.image')}</dt>
          <dd className="mono">{app.image}</dd>
        </div>
        <div>
          <dt>{t('appDetail.container.state')}</dt>
          <dd>{t(`appDetail.container.states.${app.state}`)}</dd>
        </div>
        <div>
          <dt>{t('appDetail.container.cpu')}</dt>
          <dd>{app.cpuPct === null ? none : `${String(Math.round(app.cpuPct))} %`}</dd>
        </div>
        <div>
          <dt>{t('appDetail.container.memory')}</dt>
          <dd>{app.memBytes === null ? none : formatMemory(app.memBytes, i18n.language)}</dd>
        </div>
        <div>
          <dt>{t('appDetail.container.restarts')}</dt>
          <dd>{app.restartCount}</dd>
        </div>
        <div>
          <dt>{t('appDetail.container.since')}</dt>
          <dd>{since}</dd>
        </div>
      </dl>
    </section>
  );
}
