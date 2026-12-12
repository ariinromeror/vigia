import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProblemDetail, ProblemStatus } from '@vigia/shared';
import type { Tone } from '../apps/build-app-rows.ts';
import { StatusBadge } from '../apps/status-badge.tsx';
import { Icon, type IconName } from '../icons/icon.tsx';
import { formatWhen } from '../problems/format-when.ts';
import { problemTitle } from '../problems/problem-title.ts';

const BADGE: Record<ProblemStatus, { tone: Tone; icon: IconName }> = {
  open: { tone: 'warn', icon: 'warn' },
  resolved: { tone: 'ok', icon: 'ok' },
  ignored: { tone: 'none', icon: 'x' },
};

interface Props {
  problem: ProblemDetail;
  saveFailed: boolean;
  onStatus: (status: ProblemStatus) => void;
}

/** Breadcrumbs, title, status badge, the status sentence and the status buttons. */
export function ProblemDetailHeader({ problem, saveFailed, onStatus }: Props) {
  const { t, i18n } = useTranslation();
  const title = problemTitle(problem, t);
  const badge = BADGE[problem.status];
  const back = problem.reopenCount > 0 && problem.reopenedAt !== null;
  const when = (iso: string) => formatWhen(iso, i18n.language, true);
  return (
    <div className="page-head">
      <div className="page-head-text">
        <nav className="crumbs" aria-label={t('appDetail.crumbs')}>
          <Link to="/problems">{t('problems.heading')}</Link>
          <Icon name="chevron-right" small />
          <span aria-current="page">{title}</span>
        </nav>
        <div className="title-row">
          <h1>{title}</h1>
          <StatusBadge
            tone={badge.tone}
            icon={badge.icon}
            label={t(`problems.status.${problem.status}`)}
          />
        </div>
        <p>
          {back && problem.reopenedAt !== null
            ? t('problemDetail.cameBack', { when: when(problem.reopenedAt) }) +
              (problem.resolvedAt !== null
                ? ' ' + t('problemDetail.wasResolved', { when: when(problem.resolvedAt) })
                : '')
            : t(`problemDetail.sentence.${problem.status}`)}
        </p>
        {saveFailed && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t('problemDetail.saveFailed')}
          </p>
        )}
      </div>
      <div className="page-actions">
        {problem.status === 'open' ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onStatus('resolved');
              }}
            >
              <Icon name="check" />
              {t('problemDetail.resolve')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                onStatus('ignored');
              }}
            >
              {t('problemDetail.ignore')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onStatus('open');
            }}
          >
            {t('problemDetail.reopen')}
          </button>
        )}
      </div>
    </div>
  );
}
