import { useTranslation } from 'react-i18next';
import type { AuditQuery } from '@vigia/shared';
import { Icon, type IconName } from '../icons/icon.tsx';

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
        <td colSpan={5}>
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

export function AuditLoading() {
  const { t } = useTranslation();
  return (
    <StateRow icon="clock">
      <p role="status">{t('audit.loadingText')}</p>
    </StateRow>
  );
}

export function AuditError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <StateRow icon="bad" error>
      <p className="state-title">{t('audit.error.title')}</p>
      <p>{t('audit.error.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <Icon name="refresh" />
          {t('audit.error.retry')}
        </button>
      </div>
    </StateRow>
  );
}

/** Nothing to list. The title follows the type filter ("Hoy no ha cambiado ningún ajuste"); no type gives the generic one. */
export function AuditEmpty({
  query,
  onClear,
  onShowWeek,
}: {
  query: AuditQuery;
  onClear: () => void;
  onShowWeek: () => void;
}) {
  const { t } = useTranslation();
  const filtered = Boolean(query.kind) || query.range !== '7d';
  const base = filtered ? (query.kind ?? 'filtered') : 'first';
  const when = t(`audit.empty.when.${query.range}`);
  return (
    <StateRow icon={filtered ? 'search' : 'list'}>
      <p className="state-title">{t(`audit.empty.${base}.title`, { when })}</p>
      <p>{t(`audit.empty.${base}.text`)}</p>
      {filtered && (
        <div className="signal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClear}>
            {t('audit.empty.clear')}
          </button>
          {query.range !== '7d' && (
            <button type="button" className="btn btn-quiet" onClick={onShowWeek}>
              {t('audit.empty.week')}
            </button>
          )}
        </div>
      )}
    </StateRow>
  );
}
