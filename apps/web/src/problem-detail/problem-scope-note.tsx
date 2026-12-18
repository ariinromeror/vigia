import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProblemDetail } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';

/** One line that says why a problem is not in the real list. Nothing for a real one. */
export function ProblemScopeNote({ problem }: { problem: ProblemDetail }) {
  const { t } = useTranslation();
  if (problem.scope === 'real') return null;
  const muted = problem.scope === 'muted';
  return (
    <div className="notice">
      <Icon name="info" />
      <p>
        {muted
          ? t('problemDetail.scope.muted', { reason: problem.mutedReason ?? '—' })
          : t(`problemDetail.scope.${problem.scope}`)}{' '}
        {muted && <Link to="/settings">{t('problemDetail.scope.mutedLink')}</Link>}
      </p>
    </div>
  );
}
