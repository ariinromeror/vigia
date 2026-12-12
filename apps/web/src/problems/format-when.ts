function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "today 10:44" for today, otherwise "27 nov 11:02". The time can be left out. */
export function formatWhen(
  iso: string,
  language: string,
  withTime: boolean,
  now = new Date(),
): string {
  const date = new Date(iso);
  const time = new Intl.DateTimeFormat(language, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const day = sameDay(date, now)
    ? new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(0, 'day')
    : new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' })
        .format(date)
        .replace('.', '');
  return withTime ? `${day} ${time}` : day;
}
