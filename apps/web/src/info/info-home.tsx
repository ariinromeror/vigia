import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** The right side when no topic is open. Under 1024 px it is hidden: the index is the page. */
export function InfoHome() {
  const { t } = useTranslation();
  return (
    <section className="card state info-pick">
      <Icon name="info" />
      <p className="state-title">{t('info.pick')}</p>
      <p>{t('info.pickText')}</p>
    </section>
  );
}
