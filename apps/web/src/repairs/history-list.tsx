import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { REPAIR_WATCH_DAYS } from '@vigia/shared';
import type { RepairView } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatWhen } from '../problems/format-when.ts';
import { watchDaysLeft } from './repairs-format.ts';

function Result({ repair, now }: { repair: RepairView; now: number }) {
  const { t } = useTranslation();
  if (repair.state === 'repaired') {
    return (
      <span className="badge badge--ok">
        <Icon name="ok" small />
        {t('repairs.history.repaired')}
      </span>
    );
  }
  if (repair.state === 'watching') {
    const days = watchDaysLeft(repair.appliedAt, now, REPAIR_WATCH_DAYS);
    return (
      <>
        <span className="badge badge--info">
          <Icon name="eye" small />
          {t('repairs.history.watching')}
        </span>
        <span className="meta result-reason">{t('repairs.history.daysLeft', { count: days })}</span>
      </>
    );
  }
  if (repair.failReason === 'came-back') {
    return (
      <span className="badge badge--warn">
        <Icon name="warn" small />
        {t('repairs.history.back')}
      </span>
    );
  }
  const reason = t(`repairs.history.reason.${repair.failReason ?? 'unknown'}`, { defaultValue: t('repairs.history.reason.unknown') });
  return (
    <span className="badge badge--bad badge--wrap">
      <Icon name="bad" small />
      {t('repairs.history.failed', { reason })}
    </span>
  );
}

/** "Historial": what failed, what was done, when and how it ended. The search only filters the rows already loaded. */
export function HistoryList({ repairs, now }: { repairs: RepairView[]; now: number }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = repairs.filter((r) => needle === '' || `${r.problemTitle} ${r.app ?? ''}`.toLowerCase().includes(needle));
  const when = (r: RepairView) =>
    formatWhen(r.appliedAt ?? r.closedAt ?? r.createdAt, i18n.language, true, new Date(now));
  return (
    <section className="card card--flush" aria-labelledby="h-history">
      <div className="card-head history-head">
        <h2 className="chart-title" id="h-history">
          {t('repairs.history.title')}
        </h2>
        <label className="search">
          <span className="search-label">{t('repairs.history.search')}</span>
          <input
            className="input"
            type="search"
            value={query}
            placeholder={t('repairs.history.searchPh')}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
      </div>
      <div className="table-wrap">
        <table className="table">
          <caption className="sr-only">{t('repairs.history.list')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('repairs.history.colWhat')}</th>
              <th scope="col" className="col-opt">{t('repairs.history.colDid')}</th>
              <th scope="col" className="col-opt">{t('repairs.history.colWhen')}</th>
              <th scope="col">{t('repairs.history.colResult')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr className="table-state">
                <td colSpan={4}>
                  <div className="state">
                    <Icon name="list" />
                    <p className="state-title">{t(repairs.length === 0 ? 'repairs.history.none' : 'repairs.history.noMatch')}</p>
                    {repairs.length === 0 && <p>{t('repairs.history.noneText')}</p>}
                  </div>
                </td>
              </tr>
            ) : (
              shown.map((r) => {
                const did = r.summary ?? t('repairs.history.noSummary');
                return (
                  <tr key={r.id}>
                    <td>
                      <Link className="row-link cell-main" to={`/problems/${r.problemId}`}>{r.problemTitle}</Link>
                      <span className="cell-sub">{did} · {when(r)}</span>
                    </td>
                    <td className="col-opt">{did}</td>
                    <td className="col-opt">{when(r)}</td>
                    <td><Result repair={r} now={now} /></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="card-foot">
        <span className="meta">{t('repairs.history.count', { count: shown.length })}</span>
      </div>
    </section>
  );
}
