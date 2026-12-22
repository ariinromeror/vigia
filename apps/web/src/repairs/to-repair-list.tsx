import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { RepairView } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatWhen } from '../problems/format-when.ts';

/** "Para reparar": problems left for Claude, with the state and Claude's last note. */
export function ToRepairList({ repairs, now }: { repairs: RepairView[]; now: number }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="repairs-part" aria-labelledby="h-todo">
      <div className="part-head">
        <h2 id="h-todo">{t('repairs.todo.title')}</h2>
        <span className="part-count">{repairs.length}</span>
      </div>
      {repairs.length === 0 ? (
        <div className="card state">
          <Icon name="wrench" />
          <p className="state-title">{t('repairs.todo.none')}</p>
          <p>{t('repairs.todo.noneText')}</p>
        </div>
      ) : (
        <div className="card card--flush">
          <ul className="rlist">
            {repairs.map((repair) => {
              const doing = repair.state === 'in-progress';
              const where = repair.app ?? t('problems.wholeServer');
              const since = formatWhen(repair.createdAt, i18n.language, true, new Date(now));
              return (
                <li key={repair.id}>
                  <Link className="rrow" to={`/problems/${repair.problemId}`}>
                    <span className="rrow-name">{repair.problemTitle}</span>
                    <span className={doing ? 'badge badge--info' : 'badge'}>
                      <Icon name={doing ? 'wrench' : 'clock'} small />
                      {t(doing ? 'repairs.todo.doing' : 'repairs.todo.todo')}
                    </span>
                    <Icon name="chevron-right" small />
                    <span className="rrow-sub">{t('repairs.todo.sub', { where, since })}</span>
                    {repair.lastNote && (
                      <span className="rrow-note">
                        <span>{t('repairs.todo.note', { note: repair.lastNote })}</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
