import { eq, inArray, and } from 'drizzle-orm';
import { errorEvents, insertTimelineEvent, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { unionApps } from './group-events.ts';
import type { EventGroup } from './group-events.ts';

/** A problem that just appeared or came back; the alert text uses only its title and app. */
export interface ProblemRef {
  id: string;
  title: string;
  app: string | null;
}

export interface ApplyResult {
  changedProblemIds: string[];
  timelineAdded: number;
  newProblems: ProblemRef[];
  reopened: ProblemRef[];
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
    let problemId: string;
    if (!found) {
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
        })
        .returning();
      if (!row) throw new Error('applyGroups: problem insert returned no row');
      problemId = row.id;
      await insertTimelineEvent(db, {
        serverId,
        at: g.firstAt,
        kind: 'problem-new',
        subject: g.title,
        appName: g.apps[0] ?? null,
        problemId,
      });
      result.timelineAdded += 1;
      result.newProblems.push({ id: problemId, title: g.title, app: g.apps[0] ?? null });
    } else {
      problemId = found.id;
      const reopen =
        found.status === 'resolved' && !!found.resolvedAt && g.lastAt > found.resolvedAt;
      await db
        .update(problems)
        .set({
          count: found.count + g.events.length,
          lastSeen: g.lastAt > found.lastSeen ? g.lastAt : found.lastSeen,
          sample: g.sample,
          apps: unionApps(found.apps, g.apps),
          ...(reopen
            ? { status: 'open', reopenedAt: now, reopenCount: found.reopenCount + 1 }
            : {}),
        })
        .where(eq(problems.id, found.id));
      if (reopen) {
        await insertTimelineEvent(db, {
          serverId,
          at: now,
          kind: 'problem-reopened',
          subject: found.title,
          appName: g.apps[0] ?? null,
          problemId,
        });
        result.timelineAdded += 1;
        result.reopened.push({ id: problemId, title: found.title, app: g.apps[0] ?? null });
      }
    }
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
