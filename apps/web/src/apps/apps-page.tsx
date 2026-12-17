import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { AppBoxes } from './app-boxes.tsx';
import { ListError, NoAppData, SearchEmpty } from './apps-states.tsx';
import { buildAppRows, filterAppRows } from './build-app-rows.ts';
import { useAppsSnapshot } from './use-apps-snapshot.ts';
import { useCheckStatuses } from './use-check-statuses.ts';
import { useChecks } from './use-checks.ts';
import { AddWebDrawer } from '../web-checks/add-web-drawer.tsx';
import { AddedToast } from '../web-checks/added-toast.tsx';

/** The Apps screen: containers and Render webs by boxes, problems first. */
export function AppsPage() {
  const { t } = useTranslation();
  const { apps, failed, noData, retry } = useAppsSnapshot();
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
  const loading = apps === null;
  const searching = query.trim() !== '';
  const nothingYet = noData || (!loading && rows.length === 0);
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
      <AppBoxes rows={rows} shown={shown} />
      {failed && !noData && <ListError onRetry={retry} />}
      {nothingYet && <NoAppData onRetry={retry} />}
      {!failed && !loading && searching && shown.length === 0 && rows.length > 0 && (
        <SearchEmpty
          query={query}
          onClear={() => {
            setQuery('');
          }}
        />
      )}
      <p className="sr-only" role="status">
        {loading ? t('apps.count.none') : t('apps.count.of', { shown: shown.length, total: rows.length })}
      </p>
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
