import { and, asc, eq, isNull, lte } from 'drizzle-orm';
import { alertOutbox, pushSubscriptions } from '@vigia/db';
import type { Db } from '@vigia/db';
import { PushPayload } from '@vigia/shared';
import { countOpenProblems } from './open-problems.ts';
import type { PushSend } from './push-sender.ts';

const BATCH = 20;
const TTL_SECONDS = 3600;
const RETRY_STEP_MS = 30_000;
const MAX_ATTEMPTS = 5;
const MAX_AGE_MS = 3_600_000;
const MAX_PAYLOAD_BYTES = 3072;

export interface OutboxDeps {
  db: Db;
  serverId: string;
  send: PushSend;
  now: () => Date;
  log: (msg: string) => void;
}
type Tx = Db;
type Transactional = Db & { transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> };
type OutboxRow = typeof alertOutbox.$inferSelect;
type Outcome = 'ok' | 'gone' | { error: string };

function buildPayload(row: OutboxRow, badge: number): string | null {
  const parsed = PushPayload.safeParse({ title: row.title, body: row.body, url: row.url, tag: row.tag, badge });
  if (!parsed.success) return null;
  const text = JSON.stringify(parsed.data);
  return Buffer.byteLength(text) < MAX_PAYLOAD_BYTES ? text : null;
}

async function sendToPhones(tx: Tx, deps: OutboxDeps, row: OutboxRow, payload: string, now: Date) {
  const subs = await tx.select().from(pushSubscriptions).where(eq(pushSubscriptions.serverId, deps.serverId));
  const results: Outcome[] = [];
  for (const sub of subs) {
    let outcome: Outcome;
    try {
      const { statusCode } = await deps.send(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload,
        { TTL: TTL_SECONDS, urgency: row.urgency === 'high' ? 'high' : 'normal' },
      );
      outcome = statusCode >= 200 && statusCode < 300 ? 'ok' : statusCode === 404 || statusCode === 410 ? 'gone' : { error: `status ${String(statusCode)}` };
    } catch (error) {
      outcome = { error: error instanceof Error ? error.name : 'error' };
    }
    const where = eq(pushSubscriptions.id, sub.id);
    if (outcome === 'ok') await tx.update(pushSubscriptions).set({ lastOkAt: now, lastError: null }).where(where);
    else if (outcome === 'gone') await tx.delete(pushSubscriptions).where(where);
    else await tx.update(pushSubscriptions).set({ lastError: outcome.error }).where(where);
    results.push(outcome);
  }
  return results;
}

async function markFailed(tx: Tx, deps: OutboxDeps, row: OutboxRow, now: Date, error: string, forceGiveUp = false) {
  const attempts = row.attempts + 1;
  const giveUp = forceGiveUp || attempts >= MAX_ATTEMPTS || now.getTime() - row.createdAt.getTime() >= MAX_AGE_MS;
  await tx
    .update(alertOutbox)
    .set({
      attempts,
      nextTryAt: new Date(now.getTime() + RETRY_STEP_MS * attempts),
      lastError: error,
      ...(giveUp ? { gaveUpAt: now } : {}),
    })
    .where(eq(alertOutbox.id, row.id));
  if (giveUp) deps.log(`worker: PUSH_GAVE_UP rule ${row.ruleId} after ${String(attempts)} tries`);
}

async function handleRow(tx: Tx, deps: OutboxDeps, row: OutboxRow, now: Date, badge: number): Promise<boolean> {
  const payload = buildPayload(row, badge);
  if (!payload) {
    await markFailed(tx, deps, row, now, 'invalid-payload', true);
    return false;
  }
  const results = await sendToPhones(tx, deps, row, payload, now);
  if (results.length === 0 || results.includes('ok')) {
    await tx
      .update(alertOutbox)
      .set({ sentAt: now, lastError: results.length === 0 ? 'no-subscriptions' : null })
      .where(eq(alertOutbox.id, row.id));
    return true;
  }
  const firstError = results.find((r) => typeof r !== 'string');
  await markFailed(tx, deps, row, now, typeof firstError === 'object' ? firstError.error : 'subscription-gone');
  return false;
}

/** Takes the due notices, sends each to every phone and records the result. */
export async function sendOutbox(deps: OutboxDeps): Promise<{ sent: number; failed: number }> {
  const now = deps.now();
  return (deps.db as Transactional).transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(alertOutbox)
      .where(
        and(
          eq(alertOutbox.serverId, deps.serverId),
          isNull(alertOutbox.sentAt),
          isNull(alertOutbox.gaveUpAt),
          lte(alertOutbox.nextTryAt, now),
        ),
      )
      .orderBy(asc(alertOutbox.id))
      .limit(BATCH)
      .for('update', { skipLocked: true });
    let sent = 0;
    let failed = 0;
    // Counted once per batch, and only when there is something to send.
    const badge = rows.length > 0 ? await countOpenProblems(tx, deps.serverId) : 0;
    for (const row of rows) {
      if (await handleRow(tx, deps, row, now, badge)) sent++;
      else failed++;
    }
    return { sent, failed };
  });
}
