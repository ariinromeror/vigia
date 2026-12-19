import { useTranslation } from 'react-i18next';
import { chooseLanguage } from '../i18n/index.ts';
import type { Language } from '../i18n/pick-language.ts';

/** Shows the OTHER language, written in that language, and switches to it. */
export function LanguageButton() {
  const { t, i18n } = useTranslation();
  const other: Language = i18n.resolvedLanguage === 'en' ? 'es' : 'en';
  return (
    <button
      type="button"
      className="faro-lang"
      lang={other}
      onClick={() => {
        chooseLanguage(other);
      }}
    >
      {t(`preferences.languages.${other}`)}
    </button>
  );
}
