import { useTranslation } from 'react-i18next';
import type { Language } from '../i18n/pick-language.ts';
import { fadeToLanguage } from './fade-language.ts';
import { SegmentedControl } from './segmented-control.tsx';

export function LanguageSwitch({ fill = false }: { fill?: boolean }) {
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
      fill={fill}
      onChange={(value) => {
        fadeToLanguage(value === 'en' ? 'en' : 'es');
      }}
    />
  );
}
