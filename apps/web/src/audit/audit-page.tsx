import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuditQuery } from '@vigia/shared';
import { AuditEmpty, AuditError, AuditLoading } from './audit-empty.tsx';
import { AuditFilters, DEFAULT_RANGE } from './audit-filters.tsx';
import { AuditPager } from './audit-pager.tsx';
import { AuditTable } from './audit-table.tsx';
import { useAudit } from './use-audit.ts';

const NO_FILTERS: AuditQuery = { range: DEFAULT_RANGE, page: 1 };

/** The Audit screen: a read-only log of entries, actions and settings changes. */
export function AuditPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState<AuditQuery>(NO_FILTERS);
  const { data, failed, retry } = useAudit(query);
  const entries = failed || data === null ? [] : data.entries;
  const total = failed || data === null ? 0 : data.total;
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('audit.heading')}</h1>
          <p>{t('audit.subtitle')}</p>
        </div>
      </div>
      <AuditFilters
        query={query}
        onChange={(patch) => {
          setQuery((current) => ({ ...current, ...patch, page: 1 }));
        }}
        onClearAll={() => {
          setQuery(NO_FILTERS);
        }}
      />
      <section className="card card--flush" aria-labelledby="h-audit">
        <h2 className="sr-only" id="h-audit">
          {t('audit.listTitle')}
        </h2>
        <AuditTable entries={entries}>
          {failed && <AuditError onRetry={retry} />}
          {!failed && data === null && <AuditLoading />}
          {!failed && data !== null && entries.length === 0 && (
            <AuditEmpty
              query={query}
              onClear={() => {
                setQuery(NO_FILTERS);
              }}
              onShowWeek={() => {
                setQuery((current) => ({ ...current, range: DEFAULT_RANGE, page: 1 }));
              }}
            />
          )}
        </AuditTable>
        <AuditPager
          page={query.page}
          total={total}
          onPage={(page) => {
            setQuery((current) => ({ ...current, page }));
          }}
        />
      </section>
    </>
  );
}
