import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** An address under /info that is not a topic. The layout already offers the way back. */
export function InfoNotFound() {
  const { t } = useTranslation();
  return (
    <section className="card state">
      <Icon name="search" />
      <p className="state-title">{t('info.notFound.title')}</p>
      <p>{t('info.notFound.text')}</p>
    </section>
  );
}
