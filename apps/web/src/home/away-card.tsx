import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { useVisit } from '../visit/visit-context.ts';

/** The parts that are not zero, in order, as one text joined with a dot. */
function joinParts(parts: [key: string, count: number][], t: (key: string, o: { count: number }) => string): string {
  return parts
    .filter(([, count]) => count > 0)
    .map(([key, count]) => t(`home.away.${key}`, { count }))
    .join(' · ');
}

/** "While you were away": what happened since the last visit, in two short lines. Nothing without a gap. */
export function AwayCard() {
  const { t } = useTranslation();
  const recap = useVisit();
  if (!recap) return null;
  const incidents = joinParts(
    [
      ['downs', recap.downs],
      ['outages', recap.outages],
      ['problems', recap.problems],
    ],
    t,
  );
  const backups = joinParts(
    [
      ['backupsOk', recap.backupsOk],
      ['backupsLocal', recap.backupsLocal],
      ['backupsFailed', recap.backupsFailed],
    ],
    t,
  );
  const repairs = joinParts(
    [
      ['repaired', recap.repaired],
      ['cameBack', recap.cameBack],
    ],
    t,
  );
  const needsLook = recap.backupsLocal + recap.backupsFailed > 0;
  const calm = incidents === '' && !needsLook && recap.cameBack === 0;
  return (
    <section className="card away" aria-labelledby="h-away">
      <h2 className="chart-title" id="h-away">
        {t('home.away.title')}
      </h2>
      {incidents !== '' && (
        <Link className="away-line away-line--warn" to="/timeline">
          <Icon name="warn" small />
          <span>{incidents}</span>
        </Link>
      )}
      {calm && (
        <p className="away-line away-line--ok">
          <Icon name="ok" small />
          <span>{t('home.away.calm')}</span>
        </p>
      )}
      {backups !== '' && (
        <Link
          className={needsLook ? 'away-line away-backup away-line--warn' : 'away-line away-backup'}
          to="/backups"
        >
          <Icon name={needsLook ? 'warn' : 'ok'} small />
          <span>{backups}</span>
        </Link>
      )}
      {repairs !== '' && (
        <Link
          className={recap.cameBack > 0 ? 'away-line away-backup away-line--warn' : 'away-line away-backup'}
          to="/repairs"
        >
          <Icon name={recap.cameBack > 0 ? 'warn' : 'ok'} small />
          <span>{repairs}</span>
        </Link>
      )}
    </section>
  );
}
