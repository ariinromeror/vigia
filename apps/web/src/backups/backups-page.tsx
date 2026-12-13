import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { BackupRun } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { BackupsHistory } from './backups-history.tsx';
import { BackupsNights } from './backups-nights.tsx';
import { BackupsRestore } from './backups-restore.tsx';
import { BackupsEmpty, BackupsError, BackupsLoading } from './backups-states.tsx';
import { BackupsSummary } from './backups-summary.tsx';
import { BackupsTabs, PANEL_ID, tabId, useBackupsTab } from './backups-tabs.tsx';
import { useBackups } from './use-backups.ts';

const BADGE = {
  ok: { tone: 'ok', icon: 'ok', key: 'ok' },
  failed: { tone: 'bad', icon: 'bad', key: 'failed' },
  local_only: { tone: 'warn', icon: 'warn', key: 'local' },
} as const;

function FailedNotice({ run }: { run: BackupRun }) {
  const { t } = useTranslation();
  return (
    <div className="notice notice--bad" role="alert">
      <Icon name="bad" />
      <div>
        <p className="notice-title">{t('backups.notice.title')}</p>
        <p>
          {run.errorMessage ?? t('backups.notice.fallback')}{' '}
          <Link to="/problems">{t('backups.notice.link')}</Link>
        </p>
      </div>
    </div>
  );
}

/** The Copias screen: last night's backup, its facts, the 30 nights and the history. */
export function BackupsPage() {
  const { t } = useTranslation();
  const { data, failed, retry } = useBackups();
  const tab = useBackupsTab();
  const lastRun = data?.lastRun ?? null;
  const badge = lastRun ? BADGE[lastRun.status] : null;
  const empty = data !== null && (lastRun === null || data.history.length === 0);
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <div className="title-row">
            <h1>{t('backups.heading')}</h1>
            {badge && !failed && (
              <span className={`badge badge--${badge.tone}`}>
                <Icon name={badge.icon} small />
                {t(`backups.badge.${badge.key}`)}
              </span>
            )}
          </div>
          <p>{t('backups.subtitle')}</p>
        </div>
      </div>
      {failed && <BackupsError onRetry={retry} />}
      {!failed && data === null && <BackupsLoading />}
      {!failed && empty && <BackupsEmpty />}
      {!failed && data && !empty && (
        <>
          {lastRun?.status === 'failed' && <FailedNotice run={lastRun} />}
          <BackupsSummary overview={data} />
          <BackupsTabs current={tab} />
          <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(tab)}>
            {tab === 'summary' ? (
              <div className="detail-sections">
                <BackupsNights history={data.history} />
                <BackupsRestore lastRestore={data.lastRestore} />
              </div>
            ) : (
              <BackupsHistory history={data.history} />
            )}
          </div>
        </>
      )}
    </>
  );
}
