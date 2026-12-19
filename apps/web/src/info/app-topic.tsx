import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { AppInfo } from '@vigia/shared';
import { aboutOf } from '../apps/about-of.ts';
import { NoAppData } from '../apps/apps-states.tsx';
import { Icon } from '../icons/icon.tsx';
import { useInfoData } from './info-context.ts';
import { RestartSteps } from './restart-steps.tsx';

function Gone({ name }: { name: string }) {
  const { t } = useTranslation();
  return (
    <section className="card state">
      <Icon name="search" />
      <p className="state-title">{t('info.gone.title', { name })}</p>
      <p>{t('info.gone.text')}</p>
    </section>
  );
}

function Article({ app }: { app: AppInfo }) {
  const { t, i18n } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const about = aboutOf(app.card, i18n.language);
  const shown = app.card.name ?? app.name;
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    heading.current?.focus();
  }, [app.name]);
  return (
    <article className="card info-article">
      <h1 ref={heading} tabIndex={-1}>
        {shown}
      </h1>
      {shown !== app.name && <p className="title-sub mono">{app.name}</p>}
      <p className="info-lead" lang={about?.lang}>
        {about?.text ?? t('appDetail.card.noAbout')}
      </p>
      <dl className="facts">
        <div>
          <dt>{t('appDetail.card.group')}</dt>
          <dd>{app.card.group ?? t('apps.box.unclassified')}</dd>
        </div>
        <div>
          <dt>{t('appDetail.card.kind')}</dt>
          <dd>{t(`appDetail.card.kinds.${app.card.kind}`)}</dd>
        </div>
      </dl>
      <RestartSteps app={app} />
      <Link className="btn btn-secondary" to={`/apps/${encodeURIComponent(app.name)}`}>
        <Icon name="box" />
        {t('info.open', { app: shown })}
      </Link>
    </article>
  );
}

/** One app explained: what it is for, its box and type, and how to restart it. */
export function AppTopic() {
  const { name = '' } = useParams();
  const { t } = useTranslation();
  const { apps, failed, noData, retry } = useInfoData();
  if (apps === null) {
    return failed || noData ? <NoAppData onRetry={retry} /> : <p role="status">{t('appDetail.loading')}</p>;
  }
  const app = apps.find((candidate) => candidate.name === name);
  return app ? <Article app={app} /> : <Gone name={name} />;
}
