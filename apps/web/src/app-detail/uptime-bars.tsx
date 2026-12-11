import { useTranslation } from 'react-i18next';
import type { UptimeDay } from './use-uptime.ts';

function dayLabel(date: string, language: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(
    new Date(year, month - 1, day),
  );
}

/** 30 daily bars. Not only colour: down bars are short and hatched, no-data bars are hollow. */
export function UptimeBars({ days }: { days: UptimeDay[] }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <ul className="uptime-strip" aria-label={t('appDetail.uptime.days')}>
        {days.map((day) => (
          <li key={day.date} className={`uptime-day uptime-day--${day.status}`}>
            <span className="sr-only">
              {t(`appDetail.uptime.day.${day.status}`, {
                date: dayLabel(day.date, i18n.language),
                minutes: day.downMinutes,
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="legend small" aria-hidden="true">
        <span>
          <i className="legend-swatch uptime-day--up" />
          {t('appDetail.uptime.legend.up')}
        </span>
        <span>
          <i className="legend-swatch uptime-day--down" />
          {t('appDetail.uptime.legend.down')}
        </span>
        <span>
          <i className="legend-swatch uptime-day--none" />
          {t('appDetail.uptime.legend.none')}
        </span>
      </p>
    </>
  );
}
