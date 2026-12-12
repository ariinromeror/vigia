import { and, asc, eq } from 'drizzle-orm';
import { RULES, renderAlert } from '@vigia/shared';
import type { AlertInput } from '@vigia/shared';
import type { Db } from '../client.ts';
import { alertOutbox, alertState, appSettings, pushSubscriptions } from '../schema/alerts.ts';
import { activeMaintenance } from './maintenance.ts';
import { getRuleConfig } from './rule-config.ts';

export type RaiseResult = 'queued' | 'disabled' | 'notify-off' | 'maintenance' | 'silenced';

export class AlertStoreError extends Error {
  override name = 'AlertStoreError';
  readonly code = 'ALERT_STORE_FAILED';
}

type Tx = Db;
type Transactional = Db & { transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> };

async function notifyEnabled(tx: Tx, serverId: string): Promise<boolean> {
  const [row] = await tx
    .select()
    .from(appSettings)
    .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, 'notify')));
  return (row?.value as { enabled?: boolean } | undefined)?.enabled !== false;
}

/** The language saved when the oldest phone subscribed; Spanish if there is none. */
async function textLang(tx: Tx, serverId: string): Promise<'es' | 'en'> {
  const [sub] = await tx
    .select({ lang: pushSubscriptions.lang })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.serverId, serverId))
    .orderBy(asc(pushSubscriptions.createdAt))
    .limit(1);
  return sub?.lang === 'en' ? 'en' : 'es';
}

async function raise(tx: Tx, serverId: string, input: AlertInput, now: Date): Promise<RaiseResult> {
  const def = RULES[input.rule];
  const config = await getRuleConfig(tx, serverId, input.rule);
  if (!config.enabled) return 'disabled';
  if (!(await notifyEnabled(tx, serverId))) return 'notify-off';
  if (def.section !== 'security') {
    const windows = await activeMaintenance(tx, serverId, now);
    if (windows.some((w) => w.scope === 'all' || w.scope === input.app)) return 'maintenance';
  }
  const subjectKey = input.subject ?? '';
  const key = and(
    eq(alertState.serverId, serverId),
    eq(alertState.ruleId, input.rule),
    eq(alertState.subjectKey, subjectKey),
  );
  const [state] = await tx.select().from(alertState).where(key);
  const silenceMs = (config.params.silenceMin ?? 0) * 60_000;
  if (state && now.getTime() - state.lastSentAt.getTime() < silenceMs) {
    await tx
      .update(alertState)
      .set({ silencedCount: state.silencedCount + 1 })
      .where(key);
    return 'silenced';
  }
  const payload = renderAlert(input, def, await textLang(tx, serverId), state?.silencedCount ?? 0);
  await tx.insert(alertOutbox).values({
    serverId,
    ruleId: input.rule,
    ...payload,
    urgency: def.level === 'critical' ? 'high' : 'normal',
    nextTryAt: now,
  });
  await tx
    .insert(alertState)
    .values({ serverId, ruleId: input.rule, subjectKey, lastSentAt: now, silencedCount: 0 })
    .onConflictDoUpdate({
      target: [alertState.serverId, alertState.ruleId, alertState.subjectKey],
      set: { lastSentAt: now, silencedCount: 0 },
    });
  return 'queued';
}

/** The only door for notices: checks switch, maintenance and silence, then queues the text. */
export async function raiseAlert(
  db: Db,
  serverId: string,
  input: AlertInput,
  now: Date,
): Promise<RaiseResult> {
  try {
    // The transaction handle has the same query API as Db; one cast keeps both drivers working.
    return await (db as Transactional).transaction((tx) => raise(tx, serverId, input, now));
  } catch (err) {
    throw new AlertStoreError(`alerts: could not raise ${input.rule}`, { cause: err });
  }
}
