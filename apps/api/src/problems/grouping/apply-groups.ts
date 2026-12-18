import { eq, inArray, and } from 'drizzle-orm';
import { errorEvents, insertTimelineEvent, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { unionApps } from './group-events.ts';
import type { EventGroup } from './group-events.ts';
import { groupFlags, isCounted, nextFlags } from './quiet-flags.ts';
import type { GroupFlags } from './quiet-flags.ts';

/** A problem that just appeared or came back; the alert text uses only its title and app. */
export interface ProblemRef {
  id: string;
  title: string;
  app: string | null;
  /** Kind of the first event (`app-error`, `ssh-failed`, ...): some kinds have their own notice. */
  kind: string;
}

type ProblemRow = typeof problems.$inferSelect;

export interface ApplyResult {
  changedProblemIds: string[];
  timelineAdded: number;
  newProblems: ProblemRef[];
  reopened: ProblemRef[];
}

/** A problem that starts to count: it goes to the timeline and to the notices. */
async function announceNew(
  db: Db,
  serverId: string,
  problemId: string,
  g: EventGroup,
  title: string,
  kind: string,
  result: ApplyResult,
): Promise<void> {
  await insertTimelineEvent(db, {
    serverId,
    at: g.firstAt,
    kind: 'problem-new',
    subject: title,
    appName: g.apps[0] ?? null,
    problemId,
  });
  result.timelineAdded += 1;
  result.newProblems.push({ id: problemId, title, app: g.apps[0] ?? null, kind });
}

async function insertProblem(
  db: Db,
  serverId: string,
  first: RawEvent,
  g: EventGroup,
  { loud, ...flags }: GroupFlags,
  result: ApplyResult,
): Promise<string> {
  const [row] = await db
    .insert(problems)
    .values({
      serverId,
      fingerprint: g.fingerprint,
      source: first.source,
      kind: first.kind,
      title: g.title,
      subject: g.subject,
      sample: g.sample,
      apps: g.apps,
      count: g.events.length,
      firstSeen: g.firstAt,
      lastSeen: g.lastAt,
      ...flags,
    })
    .returning();
  if (!row) throw new Error('applyGroups: problem insert returned no row');
  if (loud) await announceNew(db, serverId, row.id, g, g.title, first.kind, result);
  return row.id;
}

/** Only a loud group reopens a resolved problem or announces one that did not count. */
async function updateProblem(
  db: Db,
  serverId: string,
  found: ProblemRow,
  g: EventGroup,
  quiet: GroupFlags,
  now: Date,
  result: ApplyResult,
): Promise<string> {
  const reopen =
    quiet.loud && found.status === 'resolved' && !!found.resolvedAt && g.lastAt > found.resolvedAt;
  await db
    .update(problems)
    .set({
      count: found.count + g.events.length,
      lastSeen: g.lastAt > found.lastSeen ? g.lastAt : found.lastSeen,
      sample: g.sample,
      apps: unionApps(found.apps, g.apps),
      ...nextFlags(found, quiet),
      ...(reopen ? { status: 'open', reopenedAt: now, reopenCount: found.reopenCount + 1 } : {}),
    })
    .where(eq(problems.id, found.id));
  if (reopen) {
    await insertTimelineEvent(db, {
      serverId,
      at: now,
      kind: 'problem-reopened',
      subject: found.title,
      appName: g.apps[0] ?? null,
      problemId: found.id,
    });
    result.timelineAdded += 1;
    result.reopened.push({ id: found.id, title: found.title, app: g.apps[0] ?? null, kind: found.kind });
  }
  if (quiet.loud && found.status === 'open' && !isCounted(found))
    await announceNew(db, serverId, found.id, g, found.title, found.kind, result);
  return found.id;
}

/** Writes the groups as new or updated problems and their raw events; `now` stamps reopenings. */
export async function applyGroups(
  db: Db,
  serverId: string,
  groups: EventGroup[],
  now: Date,
): Promise<ApplyResult> {
  const result: ApplyResult = { changedProblemIds: [], timelineAdded: 0, newProblems: [], reopened: [] };
  if (groups.length === 0) return result;
  const existing = await db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.serverId, serverId),
        inArray(
          problems.fingerprint,
          groups.map((g) => g.fingerprint),
        ),
      ),
    )
    .for('update');
  const byPrint = new Map(existing.map((p) => [p.fingerprint, p]));

  for (const g of groups) {
    const first = g.events[0]?.event;
    if (!first) continue;
    const found = byPrint.get(g.fingerprint);
    const quiet = groupFlags(g.events.map((e) => e.quiet));
    const problemId = found
      ? await updateProblem(db, serverId, found, g, quiet, now, result)
      : await insertProblem(db, serverId, first, g, quiet, result);
    result.changedProblemIds.push(problemId);
    await db
      .insert(errorEvents)
      .values(
        g.events.map(({ event, at }) => ({
          serverId,
          problemId,
          eventKey: event.key,
          at,
          source: event.source,
          kind: event.kind,
          appName: event.app,
          unit: event.unit,
          message: event.message,
        })),
      )
      .onConflictDoNothing();
  }
  return result;
}
