import { useTranslation } from 'react-i18next';
import type { ProblemSummary } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { ProblemRow } from './problem-row.tsx';

/** Header and rows of the problems table. Empty, loading and error states come as children. */
export function ProblemsTable({
  items,
  children,
}: {
  items: ProblemSummary[];
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t('problems.columns.problem')}</th>
            <th scope="col">{t('problems.columns.status')}</th>
            <th scope="col" className="num col-opt">
              {t('problems.columns.times')}
            </th>
            <th scope="col" className="col-opt" aria-sort="descending">
              <span className="th-sort">
                {t('problems.columns.lastSeen')}
                <Icon name="arrow-down" small />
              </span>
              <span className="sr-only">{t('problems.columns.lastSeenSort')}</span>
            </th>
            <th scope="col" className="col-opt">
              {t('problems.columns.firstSeen')}
            </th>
            <th scope="col" className="col-opt">
              {t('problems.columns.source')}
            </th>
            <th scope="col" className="cell-go">
              <span className="sr-only">{t('problems.columns.open')}</span>
            </th>
          </tr>
        </thead>
        {items.length > 0 && (
          <tbody>
            {items.map((problem) => (
              <ProblemRow key={problem.id} problem={problem} />
            ))}
          </tbody>
        )}
        {children}
      </table>
    </div>
  );
}
