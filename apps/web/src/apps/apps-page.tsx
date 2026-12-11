import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { ListError, SearchEmpty } from './apps-states.tsx';
import { AppsTable } from './apps-table.tsx';
import { buildAppRows, filterAppRows } from './build-app-rows.ts';
import { useAppsSnapshot } from './use-apps-snapshot.ts';
import { useCheckStatuses } from './use-check-statuses.ts';
import { useChecks } from './use-checks.ts';
import { AddWebDrawer } from '../web-checks/add-web-drawer.tsx';
import { AddedToast } from '../web-checks/added-toast.tsx';

/** The Apps screen: containers plus the Render webs, problems first. */
export function AppsPage() {
  const { t } = useTranslation();
  const { apps, failed, retry } = useAppsSnapshot();
  const { checks, reload } = useChecks();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const hideToast = useCallback(() => {
    setAdded(false);
  }, []);
  const names = useMemo(
    () =>
      (checks ?? []).flatMap((check) => {
        const name = check.kind === 'render' ? (check.appName ?? check.name) : check.appName;
        return name ? [name] : [];
      }),
    [checks],
  );
  const statuses = useCheckStatuses(names);
  const rows = useMemo(
    () => buildAppRows(apps ?? [], checks ?? [], statuses),
    [apps, checks, statuses],
  );
  const shown = filterAppRows(rows, query);
  const noData = apps === null;
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('apps.title')}</h1>
          <p>{t('apps.subtitle')}</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setAdding(true);
          }}
        >
          <Icon name="globe" />
          {t('apps.addWeb')}
        </button>
      </div>
      <div className="toolbar">
        <label className="search">
          <span className="search-label">{t('apps.search.label')}</span>
          <input
            className="input"
            type="search"
            placeholder={t('apps.search.placeholder')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
      </div>
      <section className="card card--flush" aria-labelledby="h-apps">
        <h2 className="sr-only" id="h-apps">
          {t('apps.listTitle')}
        </h2>
        <AppsTable rows={shown}>
          {failed && <ListError onRetry={retry} />}
          {!failed && !noData && shown.length === 0 && query.trim() !== '' && (
            <SearchEmpty
              query={query}
              onClear={() => {
                setQuery('');
              }}
            />
          )}
        </AppsTable>
        <div className="card-foot">
          <span className="meta" role="status">
            {noData
              ? t('apps.count.none')
              : t('apps.count.of', { shown: shown.length, total: rows.length })}
          </span>
        </div>
      </section>
      {adding && (
        <AddWebDrawer
          containers={(apps ?? []).map((app) => app.name)}
          onClose={() => {
            setAdding(false);
          }}
          onAdded={() => {
            setAdding(false);
            setAdded(true);
            reload();
          }}
        />
      )}
      {added && <AddedToast onDone={hideToast} />}
    </>
  );
}
