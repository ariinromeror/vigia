import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../icons/icon.tsx';

function StateCard({
  icon,
  error = false,
  children,
}: {
  icon: IconName;
  error?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="card">
      <div className={error ? 'state state--error' : 'state'} role={error ? 'alert' : undefined}>
        <Icon name={icon} />
        {children}
      </div>
    </section>
  );
}

export function BackupsLoading() {
  const { t } = useTranslation();
  return (
    <StateCard icon="clock">
      <p role="status">{t('backups.loadingText')}</p>
    </StateCard>
  );
}

export function BackupsError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <StateCard icon="bad" error>
      <p className="state-title">{t('backups.error.title')}</p>
      <p>{t('backups.error.text')}</p>
      <div className="signal-foot">
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <Icon name="refresh" />
          {t('backups.error.retry')}
        </button>
      </div>
    </StateCard>
  );
}

/** No copy has run yet: first days of use. */
export function BackupsEmpty() {
  const { t } = useTranslation();
  return (
    <StateCard icon="archive">
      <p className="state-title">{t('backups.empty.title')}</p>
      <p>{t('backups.empty.text')}</p>
    </StateCard>
  );
}
