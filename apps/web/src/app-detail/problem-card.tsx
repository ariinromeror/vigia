import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { StatusBadge } from '../apps/status-badge.tsx';
import { formatWhen } from '../problems/format-when.ts';
import { problemTitle } from '../problems/problem-title.ts';
import { useProblems } from '../problems/use-problems.ts';

/** The open problem of this app, if any. Paints nothing when there is none. */
export function ProblemCard({ name }: { name: string }) {
  const { t, i18n } = useTranslation();
  const filters = useMemo(() => ({ app: name, status: 'open' as const }), [name]);
  const { data } = useProblems(filters);
  const open = data?.items[0];
  if (!open) return null;
  return (
    <section className="section" aria-labelledby="h-prob">
      <div className="section-head">
        <h2 className="chart-title" id="h-prob">
          {t('appDetail.problem.title')}
        </h2>
        <span className="meta">
          {t('appDetail.problem.since', { when: formatWhen(open.firstSeen, i18n.language, true) })}
        </span>
      </div>
      <p>
        <StatusBadge tone="warn" icon="warn" label={problemTitle(open, t)} />
      </p>
      <p>
        <Link to={`/problems/${open.id}`}>{t('appDetail.problem.view')}</Link>
      </p>
    </section>
  );
}
