import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { groupByDay } from './group-by-day.ts';
import { TimelineEmpty, TimelineError, TimelineLoading } from './timeline-empty.tsx';
import { TimelineFilters } from './timeline-filters.tsx';
import { TimelineRow } from './timeline-row.tsx';
import { useTimeline, type TimelineFilters as Filters } from './use-timeline.ts';

const NO_FILTERS: Filters = { kinds: [] };

/** The Timeline screen: what happened and when, by day. */
export function TimelinePage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const { data, failed, apps, retry } = useTimeline(filters);
  const events = failed || data === null ? [] : data.events;
  const days = groupByDay(events, i18n.language);
  const showEmpty = !failed && data !== null && events.length === 0;
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('timeline.heading')}</h1>
          <p>{t('timeline.subtitle')}</p>
        </div>
      </div>
      <TimelineFilters
        filters={filters}
        apps={apps}
        onChange={(patch) => {
          setFilters((current) => ({ ...current, ...patch }));
        }}
        onClearAll={() => {
          setFilters(NO_FILTERS);
        }}
      />
      <section className="card card--flush" aria-labelledby="h-timeline">
        <h2 className="sr-only" id="h-timeline">
          {t('timeline.listTitle')}
        </h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col" aria-sort="descending">
                  <span className="th-sort">{t('timeline.columns.time')}</span>
                  <span className="sr-only">{t('timeline.columns.timeSort')}</span>
                </th>
                <th scope="col">{t('timeline.columns.what')}</th>
                <th scope="col" className="col-opt">
                  {t('timeline.columns.kind')}
                </th>
                <th scope="col" className="num col-opt">
                  {t('timeline.columns.lasted')}
                </th>
              </tr>
            </thead>
            {days.map((day) => (
              <tbody key={day.key}>
                <tr className="row-day">
                  <th colSpan={4} scope="rowgroup">
                    {day.label}
                  </th>
                </tr>
                {day.events.map((event) => (
                  <TimelineRow key={event.id} event={event} />
                ))}
              </tbody>
            ))}
            {failed && <TimelineError onRetry={retry} />}
            {!failed && data === null && <TimelineLoading />}
            {showEmpty && (
              <TimelineEmpty
                filters={filters}
                onClear={() => {
                  setFilters(NO_FILTERS);
                }}
                onShowAllOfApp={() => {
                  setFilters((current) => ({ ...current, kinds: [] }));
                }}
              />
            )}
          </table>
        </div>
        <div className="card-foot">
          <span className="meta" role="status">
            {t('timeline.footer.events', { count: events.length })}
            {days.length > 0 && ` ${t('timeline.footer.days', { count: days.length })}`}
          </span>
          {data?.truncated && !failed && <span className="meta">{t('timeline.truncated')}</span>}
        </div>
      </section>
    </>
  );
}
