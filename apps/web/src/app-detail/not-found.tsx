import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../icons/icon.tsx';

/** Shown when no container and no watched web has this name. */
export function AppNotFound({ name }: { name: string }) {
  const { t } = useTranslation();
  return (
    <div className="state">
      <Icon name="search" />
      <p className="state-title">{t('appDetail.notFound.title', { name })}</p>
      <p>{t('appDetail.notFound.text')}</p>
      <Link className="btn btn-secondary" to="/apps">
        {t('appDetail.notFound.back')}
      </Link>
    </div>
  );
}
