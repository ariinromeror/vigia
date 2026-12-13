import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

export type BackupsTab = 'summary' | 'history';
const TABS: readonly BackupsTab[] = ['summary', 'history'];

/** The tab in the address (?tab=history); anything else is the summary. */
export function useBackupsTab(): BackupsTab {
  const [params] = useSearchParams();
  return params.get('tab') === 'history' ? 'history' : 'summary';
}

export const tabId = (tab: BackupsTab) => `backups-tab-${tab}`;
export const PANEL_ID = 'backups-panel';

/** Resumen / Historial. Each tab is a link, so the address says which one is open. */
export function BackupsTabs({ current }: { current: BackupsTab }) {
  const { t } = useTranslation();
  return (
    <div className="tabs" role="tablist" aria-label={t('backups.tabs.label')}>
      {TABS.map((tab) => (
        <Link
          key={tab}
          id={tabId(tab)}
          className="tab"
          role="tab"
          aria-selected={tab === current}
          aria-controls={PANEL_ID}
          to={`?tab=${tab}`}
          replace
        >
          {t(`backups.tabs.${tab}`)}
        </Link>
      ))}
    </div>
  );
}
