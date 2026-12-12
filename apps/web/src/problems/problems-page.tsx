import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProblemsEmpty, ProblemsError, ProblemsLoading } from './problems-empty.tsx';
import { ProblemsFilters } from './problems-filters.tsx';
import { ProblemsPager } from './problems-pager.tsx';
import { ProblemsTable } from './problems-table.tsx';
import { useProblems, type ProblemFilters } from './use-problems.ts';

/** The Problems screen: grouped errors of the apps and the system, filtered and paged. */
export function ProblemsPage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<ProblemFilters>({});
  const { data, failed, apps, retry } = useProblems(filters);
  const change = (patch: ProblemFilters) => {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  };
  const showEmpty = !failed && data !== null && data.items.length === 0;
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('problems.heading')}</h1>
          <p>{t('problems.subtitle')}</p>
        </div>
      </div>
      <ProblemsFilters
        filters={filters}
        apps={apps}
        onChange={change}
        onClearAll={() => {
          setFilters({});
        }}
      />
      <section className="card card--flush" aria-labelledby="h-problems">
        <h2 className="sr-only" id="h-problems">
          {t('problems.listTitle')}
        </h2>
        <ProblemsTable items={failed ? [] : (data?.items ?? [])}>
          {failed && <ProblemsError onRetry={retry} />}
          {!failed && data === null && <ProblemsLoading />}
          {showEmpty && (
            <ProblemsEmpty
              filters={filters}
              onClear={() => {
                setFilters({});
              }}
              onShowResolved={() => {
                change({ status: 'resolved' });
              }}
            />
          )}
        </ProblemsTable>
        <ProblemsPager
          list={failed ? null : data}
          onPage={(page) => {
            setFilters((current) => ({ ...current, page }));
          }}
        />
      </section>
    </>
  );
}
