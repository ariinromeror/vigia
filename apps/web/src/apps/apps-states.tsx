import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

function RetryButton({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="btn btn-secondary" onClick={onRetry}>
      <Icon name="refresh" />
      {t('apps.error.retry')}
    </button>
  );
}

/** Shown when the search matches nothing. The search box stays above it. */
export function SearchEmpty({ query, onClear }: { query: string; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="card state">
      <Icon name="search" />
      <p className="state-title">{t('apps.empty.title', { query })}</p>
      <p>{t('apps.empty.text')}</p>
      <button type="button" className="btn btn-secondary" onClick={onClear}>
        {t('apps.empty.clear')}
      </button>
    </section>
  );
}

/** Shown until the server sends its first report. */
export function NoAppData({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="card state">
      <Icon name="box" />
      <p className="state-title">{t('apps.noData.title')}</p>
      <p>{t('apps.noData.text')}</p>
      <RetryButton onRetry={onRetry} />
    </section>
  );
}

/** Shown when Vigía cannot read the app list. */
export function ListError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="card state state--error" role="alert">
      <Icon name="bad" />
      <p className="state-title">{t('apps.error.title')}</p>
      <p>{t('apps.error.text')}</p>
      <RetryButton onRetry={onRetry} />
    </section>
  );
}
