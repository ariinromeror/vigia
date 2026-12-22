import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { DeepReview } from './deep-review.tsx';
import { HistoryList } from './history-list.tsx';
import { ScoreboardCard } from './scoreboard-card.tsx';
import { ToRepairList } from './to-repair-list.tsx';
import { useRepairs } from './use-repairs.ts';
import { WaitingList } from './waiting-list.tsx';

/** The Reparador screen: the 30-day scoreboard, what waits for a yes, what is left to repair and the history. */
export function RepairsPage() {
  const { t } = useTranslation();
  const { data, failed, retry, reload } = useRepairs();
  const now = Date.now();
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('repairs.heading')}</h1>
          <p>{t('repairs.subtitle')}</p>
        </div>
        <DeepReview />
      </div>
      {failed && (
        <section className="card state state--error" role="alert">
          <Icon name="bad" />
          <p className="state-title">{t('repairs.error.title')}</p>
          <p>{t('repairs.error.text')}</p>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            <Icon name="refresh" />
            {t('repairs.error.retry')}
          </button>
        </section>
      )}
      {!failed && data === null && (
        <section className="card state">
          <Icon name="clock" />
          <p role="status">{t('repairs.loading')}</p>
        </section>
      )}
      {!failed && data && (
        <div className="repairs-body">
          <ScoreboardCard scoreboard={data.scoreboard} />
          <div className="repairs-cols">
            <WaitingList proposals={data.proposals} now={now} onChanged={reload} />
            <ToRepairList repairs={data.todo} now={now} />
          </div>
          <HistoryList repairs={data.history} now={now} />
        </div>
      )}
    </>
  );
}
