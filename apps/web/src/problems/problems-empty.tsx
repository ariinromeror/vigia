import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, type IconName } from '../icons/icon.tsx';
import type { ProblemFilters } from './use-problems.ts';

function StateRow({
  icon,
  error = false,
  children,
}: {
  icon: IconName;
  error?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tbody className="table-state">
      <tr>
        <td colSpan={7}>
          <div
            className={error ? 'state state--error' : 'state'}
            role={error ? 'alert' : undefined}
          >
            <Icon name={icon} />
            {children}
          </div>
        </td>
      </tr>
    </tbody>
  );
}

export function ProblemsLoading() {
  const { t } = useTranslation();
  return (
    <StateRow icon="clock">
      <p role="status">{t('problems.loadingText')}</p>
    </StateRow>
  );
}

export function ProblemsError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <StateRow icon="bad" error>
      <p className="state-title">{t('problems.error.title')}</p>
      <p>{t('problems.error.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <Icon name="refresh" />
          {t('problems.error.retry')}
        </button>
      </div>
    </StateRow>
  );
}

/** Nothing to list: first use, an app with no open problems, or filters that match nothing. */
export function ProblemsEmpty({
  filters,
  onClear,
  onShowResolved,
}: {
  filters: ProblemFilters;
  onClear: () => void;
  onShowResolved: () => void;
}) {
  const { t } = useTranslation();
  const filtered = Boolean(filters.q || filters.app || filters.source || filters.status);
  const scope = filters.scope ?? 'real';
  if (!filtered && scope !== 'real')
    return (
      <StateRow icon="ok">
        <p className="state-title">{t(`problems.empty.scope.${scope}`)}</p>
      </StateRow>
    );
  if (!filtered)
    return (
      <StateRow icon="ok">
        <p className="state-title">{t('problems.empty.first.title')}</p>
        <p>{t('problems.empty.first.text')}</p>
        <div className="signal-foot">
          <Link className="btn btn-secondary" to="/apps">
            {t('problems.empty.first.apps')}
          </Link>
        </div>
      </StateRow>
    );
  const app = filters.app;
  const openOnes =
    app !== undefined && app !== '' && (!filters.status || filters.status === 'open');
  return (
    <StateRow icon={openOnes ? 'ok' : 'search'}>
      <p className="state-title">
        {openOnes ? t('problems.empty.app.title', { app }) : t('problems.empty.filtered.title')}
      </p>
      <p>{openOnes ? t('problems.empty.app.text') : t('problems.empty.filtered.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onClear}>
          {t('problems.empty.clear')}
        </button>
        {openOnes && (
          <button type="button" className="btn btn-quiet" onClick={onShowResolved}>
            {t('problems.empty.app.resolved', { app })}
          </button>
        )}
      </div>
    </StateRow>
  );
}
