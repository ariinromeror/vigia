import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** Vigía has not taken its first measurement yet. */
export function ServerEmpty({ onCheck, showCheck }: { onCheck: () => void; showCheck: boolean }) {
  const { t } = useTranslation();
  return (
    <section className="card state">
      <Icon name="clock" />
      <p className="state-title">{t('server.empty.title')}</p>
      <p>{t('server.empty.text')}</p>
      {showCheck && (
        <button type="button" className="btn btn-primary" onClick={onCheck}>
          {t('server.silent.check')}
        </button>
      )}
    </section>
  );
}
