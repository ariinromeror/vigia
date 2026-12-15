import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '../preferences/language-switch.tsx';
import { ThemeSwitch } from '../preferences/theme-switch.tsx';

const REPO_URL = 'https://github.com/ariinromeror/vigia';

/** Top notice of the public demo: says the data is simulated, links the code, offers language and theme. */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <div className="demo-banner" role="region" aria-label={t('demo.regionLabel')}>
      <p className="demo-banner-text">
        {t('demo.notice')}{' '}
        <a className="demo-banner-link" href={REPO_URL} target="_blank" rel="noreferrer noopener">
          {t('demo.repo')}
        </a>
      </p>
      <div className="demo-banner-controls">
        <LanguageSwitch />
        <ThemeSwitch />
      </div>
    </div>
  );
}
