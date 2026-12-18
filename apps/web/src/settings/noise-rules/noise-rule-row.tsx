import { useTranslation } from 'react-i18next';
import type { NoiseRuleView } from '@vigia/shared';
import { formatAgo } from '../format-ago.ts';

/** One rule: what it names, its pattern, why it exists and, once active, what it has muted. Actions come as children. */
export function NoiseRuleRow({
  rule,
  lead,
  children,
}: {
  rule: NoiseRuleView;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const active = rule.status === 'active';
  return (
    <div className="set-row">
      {lead}
      <span className="set-row-text">
        <span className="set-row-title">
          {rule.subject} <span className="small muted">· {t(`problems.source.${rule.source}`)}</span>
        </span>
        <code className="mono noise-pattern">{rule.pattern}</code>
        <span className="small">{rule.reason}</span>
        {active && (
          <>
            <span className="small muted">
              {rule.lastMutedAt === null
                ? t('settings.noise.mutedNone')
                : t('settings.noise.muted', {
                    count: rule.mutedCount,
                    ago: formatAgo(rule.lastMutedAt, i18n.language),
                  })}
            </span>
            <span className="small muted">{t('settings.noise.problems', { count: rule.problems })}</span>
          </>
        )}
      </span>
      <div className="set-row-actions">{children}</div>
    </div>
  );
}
