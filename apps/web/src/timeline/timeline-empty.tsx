import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../icons/icon.tsx';
import { DEFAULT_DAYS, groupOf } from './timeline-kinds.ts';
import type { TimelineFilters } from './use-timeline.ts';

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
        <td colSpan={4}>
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

export function TimelineLoading() {
  const { t } = useTranslation();
  return (
    <StateRow icon="clock">
      <p role="status">{t('timeline.loadingText')}</p>
    </StateRow>
  );
}

export function TimelineError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <StateRow icon="bad" error>
      <p className="state-title">{t('timeline.error.title')}</p>
      <p>{t('timeline.error.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <Icon name="refresh" />
          {t('timeline.error.retry')}
        </button>
      </div>
    </StateRow>
  );
}

/** Nothing to list: first use, one app that did not go down, or filters that match nothing. */
export function TimelineEmpty({
  filters,
  onClear,
  onShowAllOfApp,
}: {
  filters: TimelineFilters;
  onClear: () => void;
  onShowAllOfApp: () => void;
}) {
  const { t } = useTranslation();
  const days = filters.days ?? DEFAULT_DAYS;
  const filtered = Boolean(filters.q || filters.app || filters.kinds.length > 0);
  if (!filtered)
    return (
      <StateRow icon="ok">
        <p className="state-title">{t('timeline.empty.first.title')}</p>
        <p>{t('timeline.empty.first.text')}</p>
      </StateRow>
    );
  const app = filters.app;
  const noDowns = Boolean(app) && groupOf(filters.kinds)?.id === 'down';
  return (
    <StateRow icon={noDowns ? 'ok' : 'search'}>
      <p className="state-title">
        {noDowns
          ? t('timeline.empty.app.title', { app, range: t(`timeline.rangeLong.${String(days)}`) })
          : t('timeline.empty.filtered.title')}
      </p>
      <p>{noDowns ? t('timeline.empty.app.text') : t('timeline.empty.filtered.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onClear}>
          {t('timeline.empty.clear')}
        </button>
        {noDowns && (
          <button type="button" className="btn btn-quiet" onClick={onShowAllOfApp}>
            {t('timeline.empty.app.all', { app })}
          </button>
        )}
      </div>
    </StateRow>
  );
}
