import { errorEvents, noiseRules, problems, problemScopeWhere } from '@vigia/db';
import type { Db } from '@vigia/db';
import { scopeOf } from '@vigia/shared';
import type { ProblemDetail, ProblemListQuery, ProblemOccurrence, ProblemSummary } from '@vigia/shared';
import { and, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { escapeLike } from '../search/escape-like.ts';
import { hasNote } from './notes/note-store.ts';

export const PAGE_SIZE = 25;

type Row = typeof problems.$inferSelect;

export function toSummary(row: Row): ProblemSummary {
  return {
    id: row.id,
    source: row.source as ProblemSummary['source'],
    kind: row.kind as ProblemSummary['kind'],
    title: row.title,
    subject: row.subject,
    apps: row.apps,
    status: row.status as ProblemSummary['status'],
    scope: scopeOf(row),
    count: row.count,
    firstSeen: row.firstSeen.toISOString(),
    lastSeen: row.lastSeen.toISOString(),
  };
}

function listFilters(serverId: string, q: ProblemListQuery): SQL | undefined {
  const text = q.q ? `%${escapeLike(q.q)}%` : null;
  return and(
    eq(problems.serverId, serverId),
    problemScopeWhere(q.scope),
    q.app ? sql`${problems.apps} @> ARRAY[${q.app}]::text[]` : undefined,
    q.source ? eq(problems.source, q.source) : undefined,
    q.status ? eq(problems.status, q.status) : undefined,
    q.from ? gte(problems.lastSeen, new Date(q.from)) : undefined,
    q.to ? lte(problems.lastSeen, new Date(q.to)) : undefined,
    text ? or(ilike(problems.title, text), ilike(problems.sample, text)) : undefined,
  );
}

export async function listProblems(db: Db, serverId: string, q: ProblemListQuery) {
  const where = listFilters(serverId, q);
  const rows = await db
    .select()
    .from(problems)
    .where(where)
    .orderBy(desc(problems.lastSeen), desc(problems.id))
    .limit(PAGE_SIZE)
    .offset((q.page - 1) * PAGE_SIZE);
  const [counted] = await db.select({ total: sql<number>`count(*)::int` }).from(problems).where(where);
  return { items: rows.map(toSummary), total: counted?.total ?? 0, page: q.page, pageSize: PAGE_SIZE };
}

async function mutedReasonOf(db: Db, ruleId: string | null): Promise<string | null> {
  if (ruleId === null) return null;
  const [rule] = await db.select({ reason: noiseRules.reason }).from(noiseRules).where(eq(noiseRules.id, ruleId));
  return rule?.reason ?? null;
}

/** One problem with `hasNote` and, when a noise rule mutes it, that rule's reason; the note text is never read here. */
export async function getProblem(db: Db, serverId: string, id: string): Promise<ProblemDetail | null> {
  const [row] = await db
    .select()
    .from(problems)
    .where(and(eq(problems.id, id), eq(problems.serverId, serverId)));
  if (!row) return null;
  return {
    ...toSummary(row),
    sample: row.sample,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    reopenedAt: row.reopenedAt?.toISOString() ?? null,
    reopenCount: row.reopenCount,
    hasNote: await hasNote(db, id),
    mutedReason: await mutedReasonOf(db, row.mutedBy),
  };
}

export async function listOccurrences(db: Db, problemId: string, limit: number): Promise<ProblemOccurrence[]> {
  const rows = await db
    .select({ at: errorEvents.at, message: errorEvents.message, app: errorEvents.appName })
    .from(errorEvents)
    .where(eq(errorEvents.problemId, problemId))
    .orderBy(desc(errorEvents.at), desc(errorEvents.id))
    .limit(limit);
  return rows.map((r) => ({ at: r.at.toISOString(), message: r.message, app: r.app }));
}
