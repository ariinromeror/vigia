import type { BackupRun } from '@vigia/shared';
import { useTranslation } from 'react-i18next';
import { formatMemory } from '../apps/format-memory.ts';
import { Icon } from '../icons/icon.tsx';
import { formatDay } from '../settings/format-ago.ts';
import { daysAgo, runMinutes } from './backups-when.ts';

/** The server keeps the last 14 copies. */
const KEPT_ON_SERVER = 14;

const BADGE = {
  ok: { tone: 'ok', icon: 'ok', key: 'ok' },
  local_only: { tone: 'warn', icon: 'warn', key: 'local' },
  failed: { tone: 'bad', icon: 'bad', key: 'failed' },
} as const;

function HistoryRow({ run }: { run: BackupRun }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const badge = BADGE[run.status];
  const date = formatDay(run.startedAt, language);
  const night =
    daysAgo(run.startedAt, Date.now()) === 0 ? t('backups.history.today', { date }) : date;
  const minutes = runMinutes(run);
  const size = run.sizeBytes === null ? null : formatMemory(run.sizeBytes, language);
  const failed = run.status === 'failed';
  const sub = size ? t('backups.history.sub', { size, minutes }) : run.errorMessage;
  return (
    <tr>
      <td className="cell-main">
        {night}
        {sub && <span className="cell-sub">{sub}</span>}
      </td>
      <td>
        <span className={`badge badge--${badge.tone}`}>
          <Icon name={badge.icon} small />
          {t(`backups.history.status.${badge.key}`)}
        </span>
      </td>
      <td className="num mono col-opt">
        {failed ? '—' : t('backups.history.minutes', { minutes })}
      </td>
      <td className="num mono col-opt">{size ?? '—'}</td>
      <td className="col-opt">
        {failed ? (
          '—'
        ) : (
          <span className={`status-text status-text--${run.offsite ? 'ok' : 'warn'}`}>
            <Icon name={run.offsite ? 'ok' : 'warn'} small />
            {t(run.offsite ? 'backups.history.offsite.yes' : 'backups.history.offsite.no')}
          </span>
        )}
      </td>
    </tr>
  );
}

/** "Historial": the copies kept on the server, newest first. */
export function BackupsHistory({ history }: { history: BackupRun[] }) {
  const { t } = useTranslation();
  const rows = history.slice(0, KEPT_ON_SERVER);
  return (
    <section className="card card--flush" aria-labelledby="h-history">
      <div className="card-head">
        <h2 className="chart-title" id="h-history">
          {t('backups.history.title')}
        </h2>
        <span className="meta">{t('backups.history.keep')}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col" aria-sort="descending">
                <span className="th-sort">
                  {t('backups.history.columns.night')}
                  <Icon name="arrow-down" />
                </span>
                <span className="sr-only">{t('backups.history.columns.nightSort')}</span>
              </th>
              <th scope="col">{t('backups.history.columns.status')}</th>
              <th scope="col" className="num col-opt">
                {t('backups.history.columns.took')}
              </th>
              <th scope="col" className="num col-opt">
                {t('backups.history.columns.size')}
              </th>
              <th scope="col" className="col-opt">
                {t('backups.history.columns.offsite')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((run) => (
              <HistoryRow key={run.id} run={run} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-foot">
        <span className="meta">{t('backups.history.count', { count: rows.length })}</span>
      </div>
    </section>
  );
}
