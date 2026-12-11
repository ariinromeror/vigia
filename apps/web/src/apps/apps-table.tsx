import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import type { AppRow } from './build-app-rows.ts';
import { ContainerAppRow } from './container-row.tsx';
import { RenderAppRow } from './render-row.tsx';

/** Header and rows of the apps table. Empty and error states are drawn by the page. */
export function AppsTable({ rows, children }: { rows: AppRow[]; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t('apps.columns.app')}</th>
            <th scope="col" aria-sort="descending">
              <span className="th-sort">
                {t('apps.columns.status')}
                <Icon name="arrow-down" small />
              </span>
              <span className="sr-only">{t('apps.columns.statusSort')}</span>
            </th>
            <th scope="col" className="col-opt">
              {t('apps.columns.check')}
            </th>
            <th scope="col" className="num col-opt">
              {t('apps.columns.cpu')}
            </th>
            <th scope="col" className="num col-opt">
              {t('apps.columns.memory')}
            </th>
            <th scope="col" className="num col-opt">
              {t('apps.columns.restarts')}
            </th>
            <th scope="col" className="col-opt">
              {t('apps.columns.running')}
            </th>
            <th scope="col" className="cell-go">
              <span className="sr-only">{t('apps.columns.open')}</span>
            </th>
          </tr>
        </thead>
        {rows.length > 0 && (
          <tbody>
            {rows.map((row) =>
              row.kind === 'container' ? (
                <ContainerAppRow key={`c:${row.name}`} row={row} />
              ) : (
                <RenderAppRow key={`r:${row.linkName}:${row.name}`} row={row} />
              ),
            )}
          </tbody>
        )}
        {children}
      </table>
    </div>
  );
}
