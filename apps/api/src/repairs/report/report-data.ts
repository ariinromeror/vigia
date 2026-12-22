import { appCards, auditLog, errorEvents, getExplanation, getSetting, problemLogSnapshots, problems, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, asc, desc, eq, gte, inArray, like, lte, ne, or } from 'drizzle-orm';
import { repairsOfProblem } from '../repair-views.ts';
import { loadMinutes } from './report-minutes.ts';
import type { ReportData, ReportEvent } from './report-types.ts';

const DAY_MS = 86_400_000;
const NEAR_MS = 5 * 60_000;
const LIMIT = 20;

const toEvent = (r: { at: Date; message: string; appName: string | null }): ReportEvent => ({
  at: r.at,
  message: r.message,
  app: r.appName,
});

/** Everything the report of one problem says, read from the database. `null` when the problem does not exist. */
export async function loadReportData(db: Db, serverId: string, problemId: string, now: Date): Promise<ReportData | null> {
  const [p] = await db.select().from(problems).where(and(eq(problems.id, problemId), eq(problems.serverId, serverId)));
  if (!p) return null;
  const app = p.apps[0] ?? null;
  const week = new Date(now.getTime() - 7 * DAY_MS);
  const events = await db
    .select({ at: errorEvents.at, message: errorEvents.message, appName: errorEvents.appName })
    .from(errorEvents)
    .where(eq(errorEvents.problemId, p.id))
    .orderBy(desc(errorEvents.at), desc(errorEvents.id))
    .limit(LIMIT);
  const neighbors = await db
    .select({ at: errorEvents.at, message: errorEvents.message, appName: errorEvents.appName })
    .from(errorEvents)
    .where(
      and(
        eq(errorEvents.serverId, serverId),
        ne(errorEvents.problemId, p.id),
        gte(errorEvents.at, new Date(p.lastSeen.getTime() - NEAR_MS)),
        lte(errorEvents.at, new Date(p.lastSeen.getTime() + NEAR_MS)),
      ),
    )
    .orderBy(asc(errorEvents.at))
    .limit(LIMIT);
  const [snap] = await db
    .select()
    .from(problemLogSnapshots)
    .where(eq(problemLogSnapshots.problemId, p.id))
    .orderBy(desc(problemLogSnapshots.capturedAt), desc(problemLogSnapshots.id))
    .limit(1);
  const timeline = app
    ? await db
        .select({ at: timelineEvents.at, endedAt: timelineEvents.endedAt, kind: timelineEvents.kind })
        .from(timelineEvents)
        .where(
          and(
            eq(timelineEvents.serverId, serverId),
            eq(timelineEvents.appName, app),
            inArray(timelineEvents.kind, ['app-down', 'action']),
            gte(timelineEvents.at, week),
          ),
        )
        .orderBy(desc(timelineEvents.at))
        .limit(LIMIT)
    : [];
  const audit = await db
    .select({ at: auditLog.at, event: auditLog.event, result: auditLog.result, detail: auditLog.detail })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.serverId, serverId),
        gte(auditLog.at, week),
        or(like(auditLog.event, 'action.%'), eq(auditLog.event, 'noise.approved'), like(auditLog.event, 'repair.%')),
      ),
    )
    .orderBy(desc(auditLog.at))
    .limit(LIMIT);
  const [card] = app
    ? await db.select().from(appCards).where(and(eq(appCards.serverId, serverId), eq(appCards.appName, app)))
    : [];
  const preferred = (await getSetting(db, serverId, 'ai.language')) === 'en' ? 'en' : 'es';
  const explained =
    (await getExplanation(db, serverId, p.fingerprint, preferred)) ??
    (await getExplanation(db, serverId, p.fingerprint, preferred === 'en' ? 'es' : 'en'));
  return {
    problem: {
      id: p.id, fingerprint: p.fingerprint, title: p.title, sample: p.sample, source: p.source, kind: p.kind,
      status: p.status, count: p.count, reopenCount: p.reopenCount, firstSeen: p.firstSeen, lastSeen: p.lastSeen,
    },
    app,
    events: events.map(toEvent),
    neighbors: neighbors.map(toEvent),
    snapshot: snap ? { capturedAt: snap.capturedAt, lines: snap.lines } : null,
    minutes: await loadMinutes(db, serverId, app, p.firstSeen, p.lastSeen),
    timeline,
    audit: audit.map((a) => ({ at: a.at, event: a.event, result: a.result, detail: JSON.stringify(a.detail) })),
    card: card
      ? {
          name: card.displayName,
          about: (preferred === 'en' ? card.aboutEn : card.aboutEs) ?? card.aboutEs ?? card.aboutEn,
          repo: card.repo,
          manageable: card.manageable,
        }
      : null,
    explanation: explained ? { simple: explained.simple, technical: explained.technical } : null,
    previous: await repairsOfProblem(db, serverId, p.id),
  };
}
