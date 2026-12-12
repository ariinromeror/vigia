import { useTranslation } from 'react-i18next';
import type { ProblemOccurrence } from '@vigia/shared';
import { formatWhen } from '../problems/format-when.ts';

/** Every time it happened, newest first. Messages are plain text. */
export function OccurrencesTable({ events }: { events: ProblemOccurrence[] }) {
  const { t, i18n } = useTranslation();
  const manyApps = new Set(events.map((event) => event.app)).size > 1;
  return (
    <section className="card card--flush" aria-labelledby="h-times">
      <div className="card-head">
        <h2 className="chart-title" id="h-times">
          {t('problemDetail.occurrences.title')}
        </h2>
        <span className="meta">{t('problemDetail.occurrences.newestFirst')}</span>
      </div>
      {events.length === 0 ? (
        <p className="occurrences-empty">{t('problemDetail.occurrences.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t('problemDetail.occurrences.when')}</th>
                <th scope="col">{t('problemDetail.occurrences.what')}</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={`${event.at}-${event.message}`}>
                  <td className="occurrence-when">{formatWhen(event.at, i18n.language, true)}</td>
                  <td>
                    <div className="occurrence-text">{event.message}</div>
                    {manyApps && event.app !== null && <div className="meta">{event.app}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
