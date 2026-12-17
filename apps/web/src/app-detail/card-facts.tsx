import { useTranslation } from 'react-i18next';
import type { AppCard } from '@vigia/shared';

/** The description in the screen language; the other one is better than none. */
function aboutOf(card: AppCard, language: string): { text: string; lang: 'es' | 'en' } | null {
  const spanish = card.aboutEs === null ? null : { text: card.aboutEs, lang: 'es' as const };
  const english = card.aboutEn === null ? null : { text: card.aboutEn, lang: 'en' as const };
  return language.startsWith('es') ? (spanish ?? english) : (english ?? spanish);
}

/** What the app is and what it is for, as its labels say. */
export function CardFacts({ card }: { card: AppCard }) {
  const { t, i18n } = useTranslation();
  const about = aboutOf(card, i18n.language);
  return (
    <section className="card" aria-labelledby="h-card">
      <h2 className="chart-title" id="h-card">
        {t('appDetail.card.title')}
      </h2>
      <dl className="facts">
        <div className="fact-wide">
          <dt>{t('appDetail.card.about')}</dt>
          <dd lang={about?.lang}>{about?.text ?? t('appDetail.card.noAbout')}</dd>
        </div>
        <div>
          <dt>{t('appDetail.card.group')}</dt>
          <dd>{card.group ?? t('apps.box.unclassified')}</dd>
        </div>
        <div>
          <dt>{t('appDetail.card.kind')}</dt>
          <dd>{t(`appDetail.card.kinds.${card.kind}`)}</dd>
        </div>
        <div>
          <dt>{t('appDetail.card.repo')}</dt>
          <dd className="mono">{card.repo ?? t('apps.none')}</dd>
        </div>
      </dl>
    </section>
  );
}
