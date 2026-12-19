import type { AppCard } from '@vigia/shared';

/** The description in the screen language; the other one is better than none. */
export function aboutOf(card: AppCard, language: string): { text: string; lang: 'es' | 'en' } | null {
  const spanish = card.aboutEs === null ? null : { text: card.aboutEs, lang: 'es' as const };
  const english = card.aboutEn === null ? null : { text: card.aboutEn, lang: 'en' as const };
  return language.startsWith('es') ? (spanish ?? english) : (english ?? spanish);
}
