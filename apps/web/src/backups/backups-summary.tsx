import type { BackupsOverview } from '@vigia/shared';
import { useTranslation } from 'react-i18next';
import { formatMemory } from '../apps/format-memory.ts';
import { Icon } from '../icons/icon.tsx';
import { formatAgo, formatDay } from '../settings/format-ago.ts';
import { clock, daysAgo, isTonight, runMinutes, whenLabel } from './backups-when.ts';

/** Off-site wording for the run the facts describe (the last good one when the last run failed). */
function offsiteText(overview: BackupsOverview, now: number): { text: string; ok: boolean } {
  const { lastRun, lastOkRun } = overview;
  const failed = lastRun?.status === 'failed';
  const run = failed ? lastOkRun : lastRun;
  if (!run?.offsite) return { text: 'backups.offsite.no', ok: false };
  if (!failed) return { text: 'backups.offsite.yes', ok: true };
  const yesterday = daysAgo(run.startedAt, now) === 1;
  return {
    text: yesterday ? 'backups.offsite.yesYesterday' : 'backups.offsite.yesLastGood',
    ok: true,
  };
}

/** The five facts: last copy, size, off-site, restore test and next run. */
export function BackupsSummary({ overview }: { overview: BackupsOverview }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const now = Date.now();
  const { lastRun, lastOkRun, lastRestore, nextRunAt } = overview;
  const failed = lastRun?.status === 'failed';
  const run = failed ? lastOkRun : lastRun;
  const offsite = offsiteText(overview, now);
  const next = isTonight(nextRunAt, now)
    ? t('backups.when.tonight', { time: clock(nextRunAt, language) })
    : whenLabel(nextRunAt, language, now);
  return (
    <dl className="facts">
      <div>
        <dt>{t(failed ? 'backups.facts.lastGood' : 'backups.facts.last')}</dt>
        <dd>
          {run
            ? t('backups.when.withMinutes', {
                when: whenLabel(run.startedAt, language, now),
                minutes: runMinutes(run),
              })
            : t('backups.facts.noneYet')}
        </dd>
      </div>
      <div>
        <dt>{t('backups.facts.size')}</dt>
        <dd>{run && run.sizeBytes !== null ? formatMemory(run.sizeBytes, language) : '—'}</dd>
      </div>
      <div>
        <dt>{t('backups.facts.offsite')}</dt>
        <dd>
          <span className={`status-text status-text--${offsite.ok ? 'ok' : 'warn'}`}>
            <Icon name={offsite.ok ? 'ok' : 'warn'} small />
            {t(offsite.text)}
          </span>
        </dd>
      </div>
      <div>
        <dt>{t('backups.facts.restore')}</dt>
        <dd>
          {lastRestore
            ? t('backups.restoreFact.ago', {
                date: formatDay(lastRestore.at, language),
                ago: formatAgo(lastRestore.at, language, now),
              })
            : t('backups.restoreFact.never')}
        </dd>
      </div>
      <div>
        <dt>{t(failed ? 'backups.facts.retry' : 'backups.facts.next')}</dt>
        <dd>{next}</dd>
      </div>
    </dl>
  );
}
