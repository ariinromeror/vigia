import { useTranslation } from 'react-i18next';
import type { Scoreboard } from '@vigia/shared';
import { formatMean } from './repairs-format.ts';

function MeanTime({ ms }: { ms: number | null }) {
  const { t } = useTranslation();
  const mean = formatMean(ms);
  if (mean === null) return <>—</>;
  const unit = (key: 'h' | 'min') => <span className="score-unit">{t(`repairs.score.${key}`)}</span>;
  return (
    <>
      {mean.hours > 0 && (
        <>
          {mean.hours} {unit('h')}{' '}
        </>
      )}
      {(mean.minutes > 0 || mean.hours === 0) && (
        <>
          {mean.minutes} {unit('min')}
        </>
      )}
    </>
  );
}

/** The last 30 days in three numbers, in one card. */
export function ScoreboardCard({ scoreboard }: { scoreboard: Scoreboard }) {
  const { t } = useTranslation();
  return (
    <section className="card score-card" aria-labelledby="h-score">
      <div className="score-head">
        <h2 id="h-score">{t('repairs.score.title')}</h2>
      </div>
      <dl className="score">
        <div>
          <dt>{t('repairs.score.found')}</dt>
          <dd>{scoreboard.found}</dd>
        </div>
        <div>
          <dt>{t('repairs.score.fixed')}</dt>
          <dd>{scoreboard.repaired}</dd>
        </div>
        <div>
          <dt>{t('repairs.score.avg')}</dt>
          <dd>
            <MeanTime ms={scoreboard.meanMs} />
          </dd>
        </div>
      </dl>
      {scoreboard.repaired === 0 && <p className="score-none">{t('repairs.score.noneYet')}</p>}
    </section>
  );
}
