import { useTranslation } from 'react-i18next';
import type { AuditEntry, AuditResult } from '@vigia/shared';
import { Icon, type IconName } from '../icons/icon.tsx';
import { auditPhrase } from './audit-phrase.ts';
import { auditWhen } from './audit-when.ts';

const RESULT_LOOK: Record<AuditResult, { tone: string; icon: IconName }> = {
  ok: { tone: 'ok', icon: 'ok' },
  rejected: { tone: 'bad', icon: 'bad' },
  failed: { tone: 'bad', icon: 'bad' },
  pending: { tone: 'none', icon: 'clock' },
};

/** One audit line: when | who | what (+ who and from on small screens) | from | result. */
export function AuditRow({ entry, now }: { entry: AuditEntry; now: Date }) {
  const { t, i18n } = useTranslation();
  const look = RESULT_LOOK[entry.result];
  const sub = entry.device
    ? t('audit.whoFrom', { who: entry.actor, from: entry.device })
    : entry.actor;
  return (
    <tr>
      <td className="cell-time">{auditWhen(entry.at, now, i18n.language, t)}</td>
      <td className="col-opt">{entry.actor}</td>
      <td>
        {auditPhrase(entry, t)}
        <span className="cell-sub">{sub}</span>
      </td>
      <td className="col-opt">
        {entry.device ?? <span className="muted">{t('audit.fromServer')}</span>}
      </td>
      <td>
        <span className={`status-text status-text--${look.tone}`}>
          <Icon name={look.icon} small />
          {t(`audit.result.${entry.result}`)}
        </span>
      </td>
    </tr>
  );
}
