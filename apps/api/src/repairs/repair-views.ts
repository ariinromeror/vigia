import { problems, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ACTIVE_REPAIR_STATES } from '@vigia/shared';
import type { RepairFailReason, RepairOrigin, RepairState, RepairView } from '@vigia/shared';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { RepairRow } from './repair-store.ts';

const SECTIONS = {
  'to-repair': ['to-repair', 'in-progress'],
  waiting: ['waiting'],
  history: ['watching', 'repaired', 'failed'],
} as const;

const viewColumns = {
  repair: repairs,
  title: problems.title,
  apps: problems.apps,
  // Written out in full: drizzle drops table names inside a subquery.
  lastNote: sql<string | null>`(select body from repair_notes where repair_notes.repair_id = repairs.id order by repair_notes.at desc, repair_notes.id desc limit 1)`,
};

function toView(r: { repair: RepairRow; title: string; apps: string[]; lastNote: string | null }): RepairView {
  const { repair } = r;
  return {
    id: repair.id,
    problemId: repair.problemId,
    problemTitle: r.title,
    app: r.apps[0] ?? null,
    state: repair.state as RepairState,
    origin: repair.origin as RepairOrigin,
    createdAt: repair.createdAt.toISOString(),
    appliedAt: repair.appliedAt?.toISOString() ?? null,
    closedAt: repair.closedAt?.toISOString() ?? null,
    summary: repair.summary,
    failReason: repair.failReason as RepairFailReason | null,
    lastNote: r.lastNote,
  };
}

function selectViews(db: Db) {
  return db.select(viewColumns).from(repairs).innerJoin(problems, eq(problems.id, repairs.problemId));
}

export async function getRepair(db: Db, serverId: string, id: string): Promise<RepairView | null> {
  const [row] = await selectViews(db).where(and(eq(repairs.id, id), eq(repairs.serverId, serverId)));
  return row ? toView(row) : null;
}

export async function activeRepairOf(db: Db, serverId: string, problemId: string): Promise<RepairView | null> {
  const [row] = await selectViews(db).where(
    and(
      eq(repairs.serverId, serverId),
      eq(repairs.problemId, problemId),
      inArray(repairs.state, [...ACTIVE_REPAIR_STATES]),
    ),
  );
  return row ? toView(row) : null;
}

/** to-repair: to-repair and in-progress; waiting: waiting; history: watching, repaired and failed. Newest first. */
export async function listRepairs(
  db: Db,
  serverId: string,
  section: keyof typeof SECTIONS,
  limit = 50,
): Promise<RepairView[]> {
  const rows = await selectViews(db)
    .where(and(eq(repairs.serverId, serverId), inArray(repairs.state, [...SECTIONS[section]])))
    .orderBy(desc(repairs.updatedAt), desc(repairs.id))
    .limit(limit);
  return rows.map(toView);
}

/** Every repair of one problem, newest first, with its last note. */
export async function repairsOfProblem(db: Db, serverId: string, problemId: string, limit = 5): Promise<RepairView[]> {
  const rows = await selectViews(db)
    .where(and(eq(repairs.serverId, serverId), eq(repairs.problemId, problemId)))
    .orderBy(desc(repairs.createdAt), desc(repairs.id))
    .limit(limit);
  return rows.map(toView);
}
