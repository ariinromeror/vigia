import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../icons/icon.tsx';

/** The id in the address matches no problem. */
export function ProblemNotFound() {
  const { t } = useTranslation();
  return (
    <div className="state">
      <Icon name="search" />
      <p className="state-title">{t('problemDetail.notFound.title')}</p>
      <p>{t('problemDetail.notFound.text')}</p>
      <Link className="btn btn-secondary" to="/problems">
        {t('problemDetail.notFound.back')}
      </Link>
    </div>
  );
}
