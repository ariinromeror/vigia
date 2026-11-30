import { useTranslation } from 'react-i18next';
import { chooseLanguage } from '../i18n/index.ts';
import type { Language } from '../i18n/pick-language.ts';
import { SegmentedControl } from './segmented-control.tsx';

export function LanguageSwitch() {
  const { t, i18n } = useTranslation();
  const current: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'es';
  return (
    <SegmentedControl
      label={t('preferences.language')}
      options={[
        { value: 'es', label: t('preferences.languages.es') },
        { value: 'en', label: t('preferences.languages.en'), lang: 'en' },
      ]}
      value={current}
      onChange={(value) => {
        chooseLanguage(value === 'en' ? 'en' : 'es');
      }}
    />
  );
}
