import type { BackupRun } from '@vigia/shared';
import { useTranslation } from 'react-i18next';
import { formatDay } from '../settings/format-ago.ts';
import { daysAgo } from './backups-when.ts';

const NIGHTS = 30;
const DAY_MS = 86_400_000;

type Cell = 'up' | 'warn' | 'down' | 'none';
const CELL_OF = { ok: 'up', local_only: 'warn', failed: 'down' } as const;
const KEY_OF = { up: 'ok', warn: 'local', down: 'failed', none: 'none' } as const;

interface Night {
  iso: string;
  cell: Cell;
}

/** 30 nights ending on the day of the newest run. The latest run of each day counts; gaps are "none". */
function lastNights(history: BackupRun[]): Night[] {
  const newest = history[0];
  if (!newest) return [];
  const end = new Date(newest.startedAt).getTime();
  return Array.from({ length: NIGHTS }, (_, i) => {
    const iso = new Date(end - (NIGHTS - 1 - i) * DAY_MS).toISOString();
    const run = history.find((r) => daysAgo(r.startedAt, new Date(iso).getTime()) === 0);
    return { iso, cell: run ? CELL_OF[run.status] : 'none' };
  });
}

function Swatch({ cell, label }: { cell: Cell; label: string }) {
  return (
    <span>
      <i className={`legend-swatch uptime-day--${cell}`} />
      {label}
    </span>
  );
}

/** "Últimas 30 noches": one cell per night. Not only colour: a failed night is short and hatched, a server-only one is short and striped. */
export function BackupsNights({ history }: { history: BackupRun[] }) {
  const { t, i18n } = useTranslation();
  const nights = lastNights(history);
  const first = nights[0];
  const last = nights[nights.length - 1];
  const anyFailed = history.some((run) => run.status === 'failed');
  const label = (night: Night) => formatDay(night.iso, i18n.language);
  const lastIsToday = last !== undefined && daysAgo(last.iso, Date.now()) === 0;
  return (
    <section className="section" aria-labelledby="h-nights">
      <div className="section-head">
        <h2 className="chart-title" id="h-nights">
          {t('backups.nights.title')}
        </h2>
        <p className="legend small" aria-hidden="true">
          <Swatch cell="up" label={t('backups.nights.legend.ok')} />
          <Swatch cell="warn" label={t('backups.nights.legend.local')} />
          {anyFailed && <Swatch cell="down" label={t('backups.nights.legend.failed')} />}
        </p>
      </div>
      <ul className="uptime-strip" aria-label={t('backups.nights.days')}>
        {nights.map((night) => (
          <li key={night.iso} className={`uptime-day uptime-day--${night.cell}`}>
            <span className="sr-only">
              {t(`backups.nights.day.${KEY_OF[night.cell]}`, { date: label(night) })}
            </span>
          </li>
        ))}
      </ul>
      {first && last && (
        <div className="uptime-axis meta" aria-hidden="true">
          <span>{label(first)}</span>
          <span>{lastIsToday ? t('backups.nights.today') : label(last)}</span>
        </div>
      )}
    </section>
  );
}
