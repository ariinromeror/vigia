import { appCards } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ruleMatches } from '@vigia/shared';
import type { NoiseRuleInput, RawEvent } from '@vigia/shared';
import { and, eq } from 'drizzle-orm';
import type { AlertLog } from '../../alerts/producers/raise-alerts.ts';
import type { LatestStore } from '../../ingest/latest-store.ts';
import { activeRules } from '../../noise/noise-store.ts';
import { inStartupWindow } from './startup-windows.ts';
import type { StartupAnchors } from './startup-windows.ts';

/** What is known about a batch before classifying each of its events. */
export interface EventContext {
  /** A container whose card says `test`. Journal events (app null) are never test. */
  isTestApp: (app: string | null) => boolean;
  inStartup: (at: Date) => boolean;
  /** The id of the first active noise rule (oldest first) that matches this event, or null. */
  muteRuleFor: (event: RawEvent) => string | null;
}

/** v1 behaviour: every event is loud. Default of recordEvents, so old callers keep working. */
export const LOUD_CONTEXT: EventContext = {
  isTestApp: () => false,
  inStartup: () => false,
  muteRuleFor: () => null,
};

export interface EventContextDeps {
  db: Db;
  serverId: string;
  latest: LatestStore;
  anchors: StartupAnchors;
}

/** Saved cards cover containers already gone; the latest snapshot wins for the ones it lists. */
async function testApps({ db, serverId, latest }: EventContextDeps): Promise<Set<string>> {
  const rows = await db
    .select({ name: appCards.appName })
    .from(appCards)
    .where(and(eq(appCards.serverId, serverId), eq(appCards.kind, 'test')));
  const names = new Set(rows.map((r) => r.name));
  for (const app of latest.getApps()?.snapshot.apps ?? []) {
    if (app.card.kind === 'test') names.add(app.name);
    else names.delete(app.name);
  }
  return names;
}

/** Active rules, oldest first. On a DB error it logs and mutes nothing. */
async function loadRules(deps: EventContextDeps, log: AlertLog): Promise<(NoiseRuleInput & { id: string })[]> {
  try {
    return await activeRules(deps.db, deps.serverId);
  } catch (err) {
    log.error({ err }, 'events: could not load noise rules, muting nothing');
    return [];
  }
}

/** Test apps from the latest snapshot plus app_cards. On a DB error it logs and counts every app as real. */
export async function loadEventContext(deps: EventContextDeps, log: AlertLog): Promise<EventContext> {
  let names = new Set<string>();
  try {
    names = await testApps(deps);
  } catch (err) {
    log.error({ err }, 'events: could not load test apps, counting every app as real');
  }
  const rules = await loadRules(deps, log);
  return {
    isTestApp: (app) => app !== null && names.has(app),
    inStartup: (at) => inStartupWindow(deps.anchors, at),
    muteRuleFor: (event) => rules.find((rule) => ruleMatches(rule, event))?.id ?? null,
  };
}
