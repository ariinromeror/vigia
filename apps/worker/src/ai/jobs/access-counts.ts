import { and, eq, gte, sql } from 'drizzle-orm';
import { auditLog, errorEvents, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';

export interface AccessCounts {
  panelOk: number;
  panelFailed: number;
  sshOk: number;
  sshFailed: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Last 24 h: panel from audit_log (login.ok / login.failed), SSH from timeline (ssh-login) and error_events (ssh-failed). */
export async function countAccesses(db: Db, serverId: string, now: Date): Promise<AccessCounts> {
  const since = new Date(now.getTime() - DAY_MS);
  const [panel] = await db
    .select({
      ok: sql<number>`count(*) filter (where ${auditLog.event} = 'login.ok')::int`,
      failed: sql<number>`count(*) filter (where ${auditLog.event} = 'login.failed')::int`,
    })
    .from(auditLog)
    .where(and(eq(auditLog.serverId, serverId), gte(auditLog.at, since)));
  const [sshOk] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(timelineEvents)
    .where(
      and(
        eq(timelineEvents.serverId, serverId),
        eq(timelineEvents.kind, 'ssh-login'),
        gte(timelineEvents.at, since),
      ),
    );
  const [sshFailed] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(errorEvents)
    .where(
      and(
        eq(errorEvents.serverId, serverId),
        eq(errorEvents.kind, 'ssh-failed'),
        gte(errorEvents.at, since),
      ),
    );
  return {
    panelOk: panel?.ok ?? 0,
    panelFailed: panel?.failed ?? 0,
    sshOk: sshOk?.n ?? 0,
    sshFailed: sshFailed?.n ?? 0,
  };
}
