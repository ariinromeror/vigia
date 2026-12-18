import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProblemStatus, ProblemSummary } from '@vigia/shared';
import { StatusBadge } from '../apps/status-badge.tsx';
import type { Tone } from '../apps/build-app-rows.ts';
import { Icon, type IconName } from '../icons/icon.tsx';
import { formatWhen } from './format-when.ts';
import { problemTitle, sourceLabel } from './problem-title.ts';

const BADGE: Record<ProblemStatus, { tone: Tone; icon: IconName }> = {
  open: { tone: 'warn', icon: 'warn' },
  resolved: { tone: 'ok', icon: 'ok' },
  ignored: { tone: 'none', icon: 'x' },
};

export function ProblemRow({ problem }: { problem: ProblemSummary }) {
  const { t, i18n } = useTranslation();
  const apps = problem.apps.length > 0 ? problem.apps.join(', ') : t('problems.wholeServer');
  const last = formatWhen(problem.lastSeen, i18n.language, true);
  const badge = BADGE[problem.status];
  return (
    <tr>
      <td>
        <Link className="row-link cell-main" to={`/problems/${problem.id}`}>
          {problemTitle(problem, t)}
        </Link>
        <span className="cell-img">{apps}</span>
        <span className="cell-sub">
          {t('problems.rowSub', { count: problem.count, apps, last })}
        </span>
      </td>
      <td>
        <StatusBadge
          tone={badge.tone}
          icon={badge.icon}
          label={t(`problems.status.${problem.status}`)}
        />
        {problem.scope !== 'real' && (
          <StatusBadge tone="none" icon="info" label={t(`problems.tag.${problem.scope}`)} />
        )}
      </td>
      <td className="num mono col-opt">{problem.count}</td>
      <td className="col-opt">{last}</td>
      <td className="col-opt muted">{formatWhen(problem.firstSeen, i18n.language, false)}</td>
      <td className="col-opt">{sourceLabel(problem.source, t)}</td>
      <td className="cell-go">
        <Icon name="chevron-right" small />
      </td>
    </tr>
  );
}
