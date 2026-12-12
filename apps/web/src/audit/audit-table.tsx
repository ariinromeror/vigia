import { useTranslation } from 'react-i18next';
import type { AuditEntry } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { AuditRow } from './audit-row.tsx';

/** The audit table: header, the rows and, below them, any loading / empty / error state. */
export function AuditTable({
  entries,
  children,
}: {
  entries: AuditEntry[];
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const now = new Date();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col" aria-sort="descending">
              <span className="th-sort">
                {t('audit.columns.time')}
                <Icon name="arrow-down" />
              </span>
              <span className="sr-only">{t('audit.columns.timeSort')}</span>
            </th>
            <th scope="col" className="col-opt">
              {t('audit.columns.who')}
            </th>
            <th scope="col">{t('audit.columns.what')}</th>
            <th scope="col" className="col-opt">
              {t('audit.columns.from')}
            </th>
            <th scope="col">{t('audit.columns.result')}</th>
          </tr>
        </thead>
        {entries.length > 0 && (
          <tbody>
            {entries.map((entry) => (
              <AuditRow key={entry.id} entry={entry} now={now} />
            ))}
          </tbody>
        )}
        {children}
      </table>
    </div>
  );
}
