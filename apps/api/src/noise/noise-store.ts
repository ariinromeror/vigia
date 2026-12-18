import { noiseRules, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { EventSource, NoiseRuleInput, NoiseRuleStatus, NoiseRuleView } from '@vigia/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { applyRuleToOpenProblems } from './apply-rule.ts';
import { NoiseError } from './noise-errors.ts';

type Row = typeof noiseRules.$inferSelect;
type Tx = Db & { transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> };

const toInput = (row: Row): NoiseRuleInput => ({
  source: row.source as EventSource,
  subject: row.subject,
  pattern: row.pattern,
  reason: row.reason,
});

/** Runs a database step; any failure of it becomes NOISE_STORE_FAILED with the cause attached. */
async function guarded<T>(what: string, step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (err) {
    if (err instanceof NoiseError) throw err;
    throw new NoiseError('NOISE_STORE_FAILED', `could not ${what}`, { cause: err });
  }
}

/** Stores new rules as `proposed`. Returns their ids in order. */
export function proposeRules(
  db: Db,
  serverId: string,
  inputs: readonly NoiseRuleInput[],
  by: string,
  now: Date,
): Promise<string[]> {
  return guarded('propose noise rules', async () => {
    if (inputs.length === 0) return [];
    const rows = await db
      .insert(noiseRules)
      .values(inputs.map((i) => ({ ...i, serverId, proposedBy: by, createdAt: now })))
      .returning();
    return rows.map((r) => r.id);
  });
}

/** Proposed and active rules, newest first; `problems` counts the open problems each one mutes now. */
export function listRules(db: Db, serverId: string): Promise<NoiseRuleView[]> {
  return guarded('list noise rules', async () => {
    const rows = await db
      .select({
        rule: noiseRules,
        // Written out in full: drizzle drops table names inside a subquery, and `id` would mean problems.id.
        problems: sql<number>`(select count(*)::int from problems where problems.muted_by = noise_rules.id and problems.status = 'open')`,
      })
      .from(noiseRules)
      .where(and(eq(noiseRules.serverId, serverId), inArray(noiseRules.status, ['proposed', 'active'])))
      .orderBy(desc(noiseRules.createdAt), desc(noiseRules.id));
    return rows.map(({ rule, problems: open }) => ({
      ...toInput(rule),
      id: rule.id,
      status: rule.status as NoiseRuleStatus,
      proposedBy: rule.proposedBy,
      createdAt: rule.createdAt.toISOString(),
      approvedAt: rule.approvedAt?.toISOString() ?? null,
      mutedCount: rule.mutedCount,
      lastMutedAt: rule.lastMutedAt?.toISOString() ?? null,
      problems: open,
    }));
  });
}

/** The rules that mute now, oldest first: the first one that matches an event wins. */
export function activeRules(db: Db, serverId: string): Promise<(NoiseRuleInput & { id: string })[]> {
  return guarded('read active noise rules', async () => {
    const rows = await db
      .select()
      .from(noiseRules)
      .where(and(eq(noiseRules.serverId, serverId), eq(noiseRules.status, 'active')))
      .orderBy(asc(noiseRules.createdAt), asc(noiseRules.id));
    return rows.map((row) => ({ ...toInput(row), id: row.id }));
  });
}

/** Approves the `proposed` rules among `ids` and mutes their open problems, in one transaction. */
export function approveRules(db: Db, serverId: string, ids: readonly string[], now: Date): Promise<string[]> {
  return guarded('approve noise rules', () =>
    (db as Tx).transaction(async (tx) => {
      if (ids.length === 0) return [];
      const rows = await tx
        .update(noiseRules)
        .set({ status: 'active', approvedAt: now })
        .where(
          and(eq(noiseRules.serverId, serverId), eq(noiseRules.status, 'proposed'), inArray(noiseRules.id, [...ids])),
        )
        .returning();
      for (const row of rows) await applyRuleToOpenProblems(tx, serverId, { ...toInput(row), id: row.id });
      const approved = new Set(rows.map((r) => r.id));
      return ids.filter((id) => approved.has(id));
    }),
  );
}

/** Changes one rule from `from` to `to`; says why when it cannot. */
async function moveRule(
  db: Db,
  serverId: string,
  id: string,
  from: NoiseRuleStatus,
  to: NoiseRuleStatus,
  now: Date,
): Promise<void> {
  const [found] = await db
    .select({ status: noiseRules.status })
    .from(noiseRules)
    .where(and(eq(noiseRules.id, id), eq(noiseRules.serverId, serverId)));
  if (!found) throw new NoiseError('NOISE_NOT_FOUND', `noise rule ${id} does not exist`);
  if (found.status !== from) {
    throw new NoiseError('NOISE_WRONG_STATUS', `noise rule ${id} is ${found.status}, not ${from}`);
  }
  await db
    .update(noiseRules)
    .set({ status: to, ...(to === 'removed' ? { removedAt: now } : {}) })
    .where(eq(noiseRules.id, id));
}

/** proposed → rejected. */
export function rejectRule(db: Db, serverId: string, id: string, now: Date): Promise<void> {
  return guarded('reject a noise rule', () => moveRule(db, serverId, id, 'proposed', 'rejected', now));
}

/** active → removed; its problems go back to the real list. */
export function removeRule(db: Db, serverId: string, id: string, now: Date): Promise<void> {
  return guarded('remove a noise rule', () =>
    (db as Tx).transaction(async (tx) => {
      await moveRule(tx, serverId, id, 'active', 'removed', now);
      await tx.update(problems).set({ mutedBy: null }).where(eq(problems.mutedBy, id));
    }),
  );
}

/** Adds what a batch muted to each rule: `n` more, and `last` if it is newer than the stored hour. */
export async function countMuted(db: Db, hits: ReadonlyMap<string, { n: number; last: Date }>): Promise<void> {
  for (const [id, { n, last }] of hits) {
    await db
      .update(noiseRules)
      .set({
        mutedCount: sql`${noiseRules.mutedCount} + ${n}`,
        lastMutedAt: sql`greatest(coalesce(${noiseRules.lastMutedAt}, ${last.toISOString()}::timestamptz), ${last.toISOString()}::timestamptz)`,
      })
      .where(eq(noiseRules.id, id));
  }
}
