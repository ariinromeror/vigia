import { getSetting, setSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { HostFacts } from '@vigia/shared';
import { z } from 'zod';
import { evaluateFacts, newFactsState } from './facts-alerts.ts';
import { raiseAlerts } from './raise-alerts.ts';
import type { AlertLog } from './raise-alerts.ts';
import { loadRuleParams } from './rule-params.ts';

export const KNOWN_PEERS_KEY = 'tailscale.knownPeers';
const KnownPeers = z.array(z.string());

export interface FactsHookDeps {
  db: Db;
  serverId: string;
  now: () => number;
}

/** Evaluates the slow host facts; the known Tailscale devices live in app_settings. Never throws. */
export function createFactsHook(deps: FactsHookDeps): (facts: HostFacts, log: AlertLog) => Promise<void> {
  let state = newFactsState();
  let loaded = false;
  return async (facts, log) => {
    try {
      if (!loaded) {
        const saved = KnownPeers.safeParse(await getSetting(deps.db, deps.serverId, KNOWN_PEERS_KEY));
        state = { ...state, knownPeers: saved.success ? saved.data : null };
        loaded = true;
      }
      const now = new Date(deps.now());
      const rules = await loadRuleParams(deps.db, deps.serverId, ['updates']);
      const before = state.knownPeers;
      const result = evaluateFacts(state, facts, rules, now);
      state = result.state;
      if (state.knownPeers !== null && JSON.stringify(state.knownPeers) !== JSON.stringify(before)) {
        await setSetting(deps.db, deps.serverId, KNOWN_PEERS_KEY, state.knownPeers, now);
      }
      await raiseAlerts(deps.db, deps.serverId, result.alerts, now, log);
    } catch (err) {
      log.error({ err }, 'ingest: facts alerts failed');
    }
  };
}
