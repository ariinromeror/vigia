import type { TFunction } from 'i18next';
import type { AuditEntry } from '@vigia/shared';

const ACTIONS = ['restart', 'stop', 'start'];
const text = (value: string | number | undefined): string =>
  value === undefined ? '' : String(value);

/** The rule behind a detail: "temp-high.celsius" -> the title of "temp-high". */
function ruleTitle(rule: string | number | undefined, t: TFunction): string {
  const id = text(rule).split('.')[0] ?? '';
  const known = id === '' ? '' : t(`alerts.rules.${id}.title`, { defaultValue: '' });
  return known || t('audit.someRule');
}

function scopeName(scope: string | number | undefined, t: TFunction): string {
  const value = text(scope);
  return value === 'all' || value === '' ? t('settings.maintenance.scopeAllLower') : value;
}

function actionWords(entry: AuditEntry, t: TFunction) {
  const action = ACTIONS.includes(text(entry.detail.action))
    ? text(entry.detail.action)
    : 'restart';
  return {
    verb: t(`audit.actionInf.${action}`),
    past: t(`audit.actionPast.${action}`),
    app: entry.target ?? t('audit.someApp'),
  };
}

function rulesPhrase(entry: AuditEntry, t: TFunction): string {
  const { rule, from, to } = entry.detail;
  const name = ruleTitle(rule, t);
  if (text(rule).includes('.')) return t('audit.phrase.rules.value', { rule: name, from, to });
  return t(to === 'on' ? 'audit.phrase.rules.on' : 'audit.phrase.rules.off', { rule: name });
}

function actionPhrase(entry: AuditEntry, t: TFunction): string {
  const words = actionWords(entry, t);
  const { reason } = entry.detail;
  switch (entry.event) {
    case 'action.requested':
      return t('audit.phrase.action.requested', words);
    case 'action.done':
      return t('audit.phrase.action.done', words);
    case 'action.failed': {
      const why = t(`audit.failReason.${text(reason)}`, { defaultValue: '' });
      return why
        ? t('audit.phrase.action.failedWhy', { ...words, why })
        : t('audit.phrase.action.failed', words);
    }
    case 'action.code-rejected':
      if (entry.detail.scope === 'security') {
        return t(
          reason === 'used'
            ? 'audit.phrase.action.usedSecurityCode'
            : 'audit.phrase.action.invalidSecurityCode',
        );
      }
      return t(
        reason === 'used' ? 'audit.phrase.action.usedCode' : 'audit.phrase.action.invalidCode',
        words,
      );
    default:
      return t('audit.phrase.action.locked');
  }
}

/** One sentence for an audit line. The API stores an event code plus a few details; the words live here. */
export function auditPhrase(entry: AuditEntry, t: TFunction): string {
  const { detail } = entry;
  switch (entry.event) {
    case 'login.ok':
      return t(detail.method === 'passkey' ? 'audit.phrase.login.okPasskey' : 'audit.phrase.login.ok');
    case 'login.failed':
      return t('audit.phrase.login.failed');
    case 'logout':
      return t('audit.phrase.logout');
    case 'action.requested':
    case 'action.done':
    case 'action.failed':
    case 'action.code-rejected':
    case 'action.code-locked':
      return actionPhrase(entry, t);
    case 'rules.changed':
      return rulesPhrase(entry, t);
    case 'maintenance.started':
      return t('audit.phrase.maintenance.started', {
        scope: scopeName(detail.scope, t),
        minutes: detail.minutes,
      });
    case 'maintenance.extended':
      return t('audit.phrase.maintenance.extended', {
        scope: scopeName(detail.scope, t),
        minutes: detail.minutes,
      });
    case 'maintenance.ended':
      return t(
        detail.reason === 'auto'
          ? 'audit.phrase.maintenance.endedAuto'
          : 'audit.phrase.maintenance.ended',
        {
          scope: scopeName(detail.scope, t),
        },
      );
    case 'notify.changed':
      return t(detail.to === 'on' ? 'audit.phrase.notify.on' : 'audit.phrase.notify.off');
    case 'push.added':
      return t('audit.phrase.push.added', { label: text(detail.label) });
    case 'push.removed':
      return t('audit.phrase.push.removed', { label: text(detail.label) });
    case 'check.created':
      return t('audit.phrase.check.created', { title: text(detail.title) });
    case 'check.changed':
      return t('audit.phrase.check.changed', { title: text(detail.title) });
    case 'check.deleted':
      return t('audit.phrase.check.deleted', { title: text(detail.title) });
    case 'connection.saved':
      return t('audit.phrase.connection.saved', { provider: entry.target ?? '' });
    case 'connection.removed':
      return t('audit.phrase.connection.removed', { provider: entry.target ?? '' });
    case 'connection.test':
      return t('audit.phrase.connection.test', { provider: entry.target ?? '' });
    case 'heartbeat.saved':
      return t('audit.phrase.heartbeat.saved');
    case 'heartbeat.removed':
      return t('audit.phrase.heartbeat.removed');
    case 'noise.proposed':
    case 'noise.approved':
    case 'noise.rejected':
    case 'noise.removed':
      return t(`audit.phrase.${entry.event}`);
    case 'passkey.added':
    case 'passkey.removed':
      return t(`audit.phrase.${entry.event}`, { label: text(detail.label) });
    case 'sessions.closed':
      return t('audit.phrase.sessions.closed', { number: Number(detail.count ?? 0) });
    case 'repair.state':
      return t('audit.phrase.repair.state', {
        from: t(`audit.repairState.${text(detail.from)}`, { defaultValue: text(detail.from) }),
        to: t(`audit.repairState.${text(detail.to)}`, { defaultValue: text(detail.to) }),
      });
    case 'repair.proposed':
    case 'repair.approved':
    case 'repair.rejected':
    case 'repair.done':
    case 'repair.failed':
      return t(`audit.phrase.${entry.event}`, { app: text(detail.app) || t('audit.someApp') });
    case 'repairer.key-created':
    case 'repairer.key-revoked':
    case 'repairer.used':
    case 'repairer.denied':
      return t(`audit.phrase.${entry.event}`);
    case 'problem.status':
      return t('audit.phrase.problem', {
        title: text(detail.title),
        status: t(`audit.problemTo.${text(detail.to)}`, { defaultValue: text(detail.to) }),
      });
  }
}
