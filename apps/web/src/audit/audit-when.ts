import type { TFunction } from 'i18next';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const DAY_MS = 24 * 3600 * 1000;

/** "today 10:31", "yesterday 18:12" or "27 nov 20:15", in the language of the screen. */
export function auditWhen(iso: string, now: Date, language: string, t: TFunction): string {
  const at = new Date(iso);
  const time = new Intl.DateTimeFormat(language, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(at);
  const days = Math.round((startOfDay(now).getTime() - startOfDay(at).getTime()) / DAY_MS);
  if (days === 0) return t('audit.when.today', { time });
  if (days === 1) return t('audit.when.yesterday', { time });
  const day = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' })
    .format(at)
    .replace('.', '');
  return t('audit.when.other', { day, time });
}
