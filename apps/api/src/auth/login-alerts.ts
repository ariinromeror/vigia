import type { Db } from '@vigia/db';
import type { AlertInput } from '@vigia/shared';
import { raiseAlerts } from '../alerts/producers/raise-alerts.ts';
import type { AlertLog } from '../alerts/producers/raise-alerts.ts';
import { loadRuleParams, param } from '../alerts/producers/rule-params.ts';
import { deviceLabel } from './device-label.ts';
import { createFailureWindow } from './failure-window.ts';
import type { FailureWindow } from './failure-window.ts';

export interface LoginAlerts {
  /** `newDevice` is the alert subject of a browser the panel did not know, or null. */
  onSuccess: (
    userAgent: string | null,
    now: Date,
    log: AlertLog,
    newDevice: string | null,
  ) => Promise<void>;
  onFailure: (now: Date, log: AlertLog) => Promise<void>;
}

const alert = (rule: AlertInput['rule'], vars: AlertInput['vars']): AlertInput => ({
  rule,
  subject: null,
  app: null,
  vars,
  url: '/',
});

/** Panel login notices. Never throws: a broken alert must not break the login. */
export function createLoginAlerts(deps: { db: Db; serverId: string }): LoginAlerts {
  let failures: FailureWindow | null = null;
  let failuresMin = 0;
  return {
    async onSuccess(userAgent, now, log, newDevice) {
      const device = deviceLabel(userAgent);
      const alerts = [alert('panel-login', { device })];
      if (newDevice !== null) alerts.push({ ...alert('new-device', { device }), subject: newDevice });
      await raiseAlerts(deps.db, deps.serverId, alerts, now, log);
    },
    async onFailure(now, log) {
      try {
        const rules = await loadRuleParams(deps.db, deps.serverId, ['login-failed']);
        const windowMin = param(rules, 'login-failed', 'windowMin');
        if (!failures || failuresMin !== windowMin) {
          failures = createFailureWindow(windowMin);
          failuresMin = windowMin;
        }
        if (failures.record(now.getTime()) < param(rules, 'login-failed', 'limit')) return;
        await raiseAlerts(deps.db, deps.serverId, [alert('login-failed', {})], now, log);
      } catch (err) {
        log.error({ err }, 'login: failed-login alert failed');
      }
    },
  };
}
