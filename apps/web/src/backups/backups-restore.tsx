import type { RestoreTest } from '@vigia/shared';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { formatDay } from '../settings/format-ago.ts';
import { daysAgo } from './backups-when.ts';

const DUE_AFTER_DAYS = 30;

/** "Prueba de restauración": what the monthly test found, and a reminder when it is due. */
export function BackupsRestore({ lastRestore }: { lastRestore: RestoreTest | null }) {
  const { t, i18n } = useTranslation();
  const due = lastRestore === null || daysAgo(lastRestore.at, Date.now()) > DUE_AFTER_DAYS;
  return (
    <section className="section" aria-labelledby="h-restore">
      <div className="section-head">
        <h2 className="chart-title" id="h-restore">
          {t('backups.restore.title')}
        </h2>
        <span className="meta">{t('backups.restore.cadence')}</span>
      </div>
      <p>
        {lastRestore
          ? t(`backups.restore.${lastRestore.status}`, {
              date: formatDay(lastRestore.at, i18n.language),
            })
          : t('backups.restore.none')}
      </p>
      {due && (
        <p className="notice">
          <Icon name="refresh" small />
          <span>{t('backups.restore.due')}</span>
        </p>
      )}
    </section>
  );
}
