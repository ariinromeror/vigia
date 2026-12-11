import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

const SHOW_MS = 5000;

/** Short "Web añadida" notice that hides itself. */
export function AddedToast({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  useEffect(() => {
    const timer = setTimeout(onDone, SHOW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [onDone]);
  return (
    <div className="toast" role="status">
      <Icon name="ok" />
      <div className="toast-body">
        <p className="toast-title">{t('webChecks.added')}</p>
      </div>
      <button
        type="button"
        className="btn btn-icon"
        aria-label={t('webChecks.add.close')}
        onClick={onDone}
      >
        <Icon name="x" />
      </button>
    </div>
  );
}
