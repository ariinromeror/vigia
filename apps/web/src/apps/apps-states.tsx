import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** Table body shown when the search matches nothing. The frame and header stay. */
export function SearchEmpty({ query, onClear }: { query: string; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <tbody className="table-state">
      <tr>
        <td colSpan={8}>
          <div className="state">
            <Icon name="search" />
            <p className="state-title">{t('apps.empty.title', { query })}</p>
            <p>{t('apps.empty.text')}</p>
            <button type="button" className="btn btn-secondary" onClick={onClear}>
              {t('apps.empty.clear')}
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  );
}

/** Table body shown when Vigía cannot read the app list. */
export function ListError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <tbody className="table-state">
      <tr>
        <td colSpan={8}>
          <div className="state state--error" role="alert">
            <Icon name="bad" />
            <p className="state-title">{t('apps.error.title')}</p>
            <p>{t('apps.error.text')}</p>
            <div className="signal-foot">
              <button type="button" className="btn btn-secondary" onClick={onRetry}>
                <Icon name="refresh" />
                {t('apps.error.retry')}
              </button>
            </div>
          </div>
        </td>
      </tr>
    </tbody>
  );
}
