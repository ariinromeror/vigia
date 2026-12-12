import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProblemDetail } from '@vigia/shared';
import { formatWhen } from '../problems/format-when.ts';
import { sourceLabel } from '../problems/problem-title.ts';

/** Times, first and last time, apps and where it was seen. */
export function ProblemFacts({ problem }: { problem: ProblemDetail }) {
  const { t, i18n } = useTranslation();
  const when = (iso: string) => formatWhen(iso, i18n.language, true);
  return (
    <dl className="facts">
      <div>
        <dt>{t('problemDetail.facts.times')}</dt>
        <dd>{problem.count}</dd>
      </div>
      <div>
        <dt>{t('problemDetail.facts.firstSeen')}</dt>
        <dd>{when(problem.firstSeen)}</dd>
      </div>
      <div>
        <dt>{t('problemDetail.facts.lastSeen')}</dt>
        <dd>{when(problem.lastSeen)}</dd>
      </div>
      <div>
        <dt>{t('problemDetail.facts.app', { count: problem.apps.length })}</dt>
        <dd>
          {problem.apps.length === 0
            ? t('problems.wholeServer')
            : problem.apps.map((name, index) => (
                <span key={name}>
                  {index > 0 && ', '}
                  <Link to={`/apps/${name}`}>{name}</Link>
                </span>
              ))}
        </dd>
      </div>
      <div>
        <dt>{t('problemDetail.facts.source')}</dt>
        <dd>{sourceLabel(problem.source, t)}</dd>
      </div>
    </dl>
  );
}
