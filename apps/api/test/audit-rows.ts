import { auditLog } from '@vigia/db';
import type { Db } from '@vigia/db';
import { asc, eq } from 'drizzle-orm';

/** Audit lines of one event, oldest first. */
export const auditRows = (db: Db, event: string) =>
  db.select().from(auditLog).where(eq(auditLog.event, event)).orderBy(asc(auditLog.id));

/** Every audit line, oldest first. */
export const allAuditRows = (db: Db) => db.select().from(auditLog).orderBy(asc(auditLog.id));
