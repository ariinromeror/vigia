import type { Db } from '@vigia/db';
import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { evaluateApps, newAppState } from './app-alerts.ts';
import { createFactsHook } from './facts-hook.ts';
import { evaluateHost, newHostState } from './host-alerts.ts';
import { raiseAlerts } from './raise-alerts.ts';
import type { AlertLog } from './raise-alerts.ts';
import { loadRuleParams } from './rule-params.ts';

export interface AlertHooksDeps {
  db: Db;
  serverId: string;
  now: () => number;
}

export interface AlertHooks {
  onHost: (host: HostStatus, log: AlertLog) => Promise<void>;
  onApps: (snapshot: AppsSnapshot, log: AlertLog) => Promise<void>;
}

/** Called by ingest after each stored report; keeps the evaluators' memory. Never throws. */
export function createAlertHooks(deps: AlertHooksDeps): AlertHooks {
  let hostState = newHostState();
  let appState = newAppState();
  const onFacts = createFactsHook(deps);
  return {
    async onHost(host, log) {
      try {
        const rules = await loadRuleParams(deps.db, deps.serverId, ['battery-low', 'memory-high', 'disk-high', 'temp-high']);
        const now = new Date(deps.now());
        const result = evaluateHost(hostState, host, rules, now);
        hostState = result.state;
        await raiseAlerts(deps.db, deps.serverId, result.alerts, now, log);
        if (host.facts) await onFacts(host.facts, log);
      } catch (err) {
        log.error({ err }, 'ingest: host alerts failed');
      }
    },
    async onApps(snapshot, log) {
      try {
        const rules = await loadRuleParams(deps.db, deps.serverId, ['app-down']);
        const now = new Date(deps.now());
        const result = evaluateApps(appState, snapshot.apps, rules, now);
        appState = result.state;
        await raiseAlerts(deps.db, deps.serverId, result.alerts, now, log);
      } catch (err) {
        log.error({ err }, 'ingest: apps alerts failed');
      }
    },
  };
}
