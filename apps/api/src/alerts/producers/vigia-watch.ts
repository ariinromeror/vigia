import type { Db } from '@vigia/db';
import type { LatestStore } from '../../ingest/latest-store.ts';
import { raiseAlerts } from './raise-alerts.ts';
import type { AlertLog } from './raise-alerts.ts';
import { loadRuleParams } from './rule-params.ts';
import { evaluateVigia, newVigiaState } from './vigia-alerts.ts';

export const VIGIA_WATCH_INTERVAL_MS = 15_000;

export interface VigiaWatchDeps {
  db: Db;
  serverId: string;
  latest: LatestStore;
  clock: () => number;
  log: AlertLog;
  intervalMs?: number;
}

/** Checks Vigía itself every 15 s. Returns the function that stops the timer. */
export function startVigiaWatch(deps: VigiaWatchDeps): () => void {
  let state = newVigiaState(new Date(deps.clock()));
  let running = false;
  const tick = async (): Promise<void> => {
    // A slow database must not stack ticks on top of each other.
    if (running) return;
    running = true;
    try {
      const now = new Date(deps.clock());
      const host = deps.latest.getHost();
      const input = {
        hostAgeS: host ? (now.getTime() - host.receivedAt.getTime()) / 1000 : null,
        apps: deps.latest.getApps()?.snapshot.apps ?? [],
      };
      const rules = await loadRuleParams(deps.db, deps.serverId, ['gatekeeper-silent', 'panel-heavy']);
      const result = evaluateVigia(state, input, rules, now);
      state = result.state;
      await raiseAlerts(deps.db, deps.serverId, result.alerts, now, deps.log);
    } catch (err) {
      deps.log.error({ err }, 'alerts: self-monitoring failed');
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), deps.intervalMs ?? VIGIA_WATCH_INTERVAL_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
  };
}
