import type { TimelineEvent } from '@vigia/shared';

export interface TimelineDay {
  key: string;
  label: string;
  events: TimelineEvent[];
}

const dayKey = (date: Date) => [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Groups events by LOCAL day, newest day first. Labels: "Hoy, lunes 30 de noviembre", "Ayer, …", "Viernes 27 de noviembre". */
export function groupByDay(
  events: TimelineEvent[],
  language: string,
  now = new Date(),
): TimelineDay[] {
  const long = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const days = new Map<string, TimelineDay>();
  for (const event of [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const date = new Date(event.at);
    const key = dayKey(date);
    if (!days.has(key)) {
      const formatted = long.format(date);
      const written = language.startsWith('es') ? formatted.replace(',', '') : formatted;
      const prefix =
        key === dayKey(now)
          ? relative.format(0, 'day')
          : key === dayKey(yesterday)
            ? relative.format(-1, 'day')
            : null;
      const label = prefix === null ? capitalize(written) : `${capitalize(prefix)}, ${written}`;
      days.set(key, { key, label, events: [] });
    }
    days.get(key)?.events.push(event);
  }
  return [...days.values()];
}
