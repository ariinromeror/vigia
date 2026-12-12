import { and, count, desc, eq, gte } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { AuditDetail, AuditEntry, AuditEvent, AuditKind, AuditQuery, AuditResult } from '@vigia/shared';
import type { Db } from '../client.ts';
import { auditLog } from '../schema/audit.ts';

export const AUDIT_PAGE_SIZE = 10;
const DAY_MS = 24 * 3600_000;

function rangeStart(range: AuditQuery['range'], now: Date): Date | null {
  if (range === 'all') return null;
  if (range === 'today') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return new Date(now.getTime() - (range === '7d' ? 7 : 30) * DAY_MS);
}

/** One page of audit lines, newest first, plus the total of all matches. */
export async function listAudit(
  db: Db,
  serverId: string,
  query: AuditQuery,
  now: Date,
): Promise<{ entries: AuditEntry[]; total: number }> {
  const conditions: SQL[] = [eq(auditLog.serverId, serverId)];
  if (query.kind) conditions.push(eq(auditLog.kind, query.kind));
  const from = rangeStart(query.range, now);
  if (from) conditions.push(gte(auditLog.at, from));
  const where = and(...conditions);

  const rows = await db
    .select()
    .from(auditLog)
    .where(where)
    .orderBy(desc(auditLog.at), desc(auditLog.id))
    .limit(AUDIT_PAGE_SIZE)
    .offset((query.page - 1) * AUDIT_PAGE_SIZE);
  const [totalRow] = await db.select({ n: count() }).from(auditLog).where(where);

  return {
    entries: rows.map((r) => ({
      id: String(r.id),
      at: r.at.toISOString(),
      actor: r.actor,
      event: r.event as AuditEvent,
      kind: r.kind as AuditKind,
      target: r.target,
      detail: r.detail as AuditDetail,
      device: r.device,
      result: r.result as AuditResult,
    })),
    total: totalRow?.n ?? 0,
  };
}
