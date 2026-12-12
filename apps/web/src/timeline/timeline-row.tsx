import { useTranslation } from 'react-i18next';
import type { TimelineEvent } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatDuration } from './duration-format.ts';
import { KIND_INFO, PERIOD_KINDS } from './timeline-kinds.ts';
import { metaText, Phrase } from './timeline-phrase.tsx';

/** "Ongoing", a short length, or null when the event has no length. */
function lengthOf(event: TimelineEvent, ongoing: string): string | null {
  if (!PERIOD_KINDS.includes(event.kind)) return null;
  if (event.endedAt === null) return ongoing;
  return formatDuration(Date.parse(event.endedAt) - Date.parse(event.at));
}

/** One event: time | icon + sentence | type | how long it lasted. */
export function TimelineRow({ event }: { event: TimelineEvent }) {
  const { t, i18n } = useTranslation();
  const info = KIND_INFO[event.kind];
  const time = new Intl.DateTimeFormat(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(event.at));
  const length = lengthOf(event, t('timeline.ongoing'));
  const meta = metaText(event, t);
  return (
    <tr>
      <td className="cell-time">{time}</td>
      <td>
        <div className={`what what--${info.tone}`}>
          <Icon name={info.icon} />
          <span className="what-text">
            <Phrase event={event} t={t} />
            {meta && <span className="meta">{meta}</span>}
            {length && (
              <span className="cell-sub">
                {event.endedAt === null ? length : t('timeline.lasted', { time: length })}
              </span>
            )}
          </span>
        </div>
      </td>
      <td className="col-opt">{t(`timeline.kind.${info.word}`)}</td>
      <td className="num col-opt">{length ?? <span className="muted">—</span>}</td>
    </tr>
  );
}
