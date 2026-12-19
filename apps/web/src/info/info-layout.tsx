import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation } from 'react-router';
import { useAppsSnapshot } from '../apps/use-apps-snapshot.ts';
import { Icon } from '../icons/icon.tsx';
import type { InfoData } from './info-context.ts';
import { InfoIndex } from './info-index.tsx';
import { INFO_PATH } from './info-paths.ts';

/** Info: the index and one topic at a time. Under 1024 px the open topic replaces the index. */
export function InfoLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { apps, failed, noData, retry } = useAppsSnapshot();
  const data: InfoData = { apps, failed, noData, retry };
  const topicOpen = pathname.replace(/\/+$/, '') !== INFO_PATH;
  const Title = topicOpen ? 'p' : 'h1';
  return (
    <>
      <div className="page-head info-head">
        <div className="page-head-text">
          <Title className="info-title">{t('info.title')}</Title>
          <p>{t('info.subtitle')}</p>
        </div>
      </div>
      <div className="info" data-topic={topicOpen ? 'open' : 'none'}>
        <InfoIndex data={data} />
        <div className="info-topic">
          {topicOpen && (
            <Link className="btn btn-quiet info-back" to={INFO_PATH}>
              <Icon name="chevron-right" />
              {t('info.back')}
            </Link>
          )}
          <Outlet context={data} />
        </div>
      </div>
    </>
  );
}
