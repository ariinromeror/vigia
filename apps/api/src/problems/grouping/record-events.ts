import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { errorEvents, insertTimelineEvent, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { applyGroups } from './apply-groups.ts';
import type { ApplyResult } from './apply-groups.ts';

const DEFAULT_SSH_WINDOW_MIN = 10;

/** What a stored batch tells the alert producers. */
export interface RecordResult extends ApplyResult {
  /** New SSH logins of this batch: only the user, never the address. */
  sshLogins: { user: string }[];
  /** SSH failures stored in the last `windowMin` minutes (not only this batch). */
  sshFailedInWindow: number;
}
import { ProblemsError } from './errors.ts';
import { clampAt, groupByFingerprint } from './group-events.ts';
import type { TimedEvent } from './group-events.ts';

/** SSH logins are not problems: they only go to the timeline. Returns the new ones. */
async function recordLogins(db: Db, serverId: string, logins: RawEvent[]): Promise<RawEvent[]> {
  if (logins.length === 0) return [];
  const seen = await db
    .select({ key: timelineEvents.dedupeKey })
    .from(timelineEvents)
    .where(
      and(
        eq(timelineEvents.serverId, serverId),
        inArray(
          timelineEvents.dedupeKey,
          logins.map((e) => e.key),
        ),
      ),
    );
  const known = new Set(seen.map((r) => r.key));
  const added: RawEvent[] = [];
  for (const e of logins) {
    if (known.has(e.key)) continue;
    known.add(e.key);
    await insertTimelineEvent(db, {
      serverId,
      at: new Date(e.at),
      kind: 'ssh-login',
      subject: e.fields.user ?? null,
      dedupeKey: e.key,
      data: e.fields.ip ? { ip: e.fields.ip } : {},
    });
    added.push(e);
  }
  return added;
}

/** Keeps only events whose key is not stored yet (and the first of repeats inside the batch). */
async function onlyNewEvents(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
): Promise<TimedEvent[]> {
  if (events.length === 0) return [];
  const stored = await db
    .select({ key: errorEvents.eventKey })
    .from(errorEvents)
    .where(
      and(
        eq(errorEvents.serverId, serverId),
        inArray(
          errorEvents.eventKey,
          events.map((e) => e.key),
        ),
      ),
    );
  const seen = new Set(stored.map((r) => r.key));
  const fresh: TimedEvent[] = [];
  for (const event of events) {
    if (seen.has(event.key)) continue;
    seen.add(event.key);
    fresh.push({ event, at: clampAt(event.at, now) });
  }
  return fresh;
}

async function countSshFailed(db: Db, serverId: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(errorEvents)
    .where(
      and(
        eq(errorEvents.serverId, serverId),
        eq(errorEvents.kind, 'ssh-failed'),
        gte(errorEvents.at, since),
      ),
    );
  return row?.n ?? 0;
}

async function store(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
  windowMin: number,
): Promise<RecordResult> {
  const logins = events.filter((e) => e.kind === 'ssh-login');
  const errors = events.filter((e) => e.kind !== 'ssh-login');
  const loginsAdded = await recordLogins(db, serverId, logins);
  const fresh = await onlyNewEvents(db, serverId, errors, now);
  const applied = await applyGroups(db, serverId, groupByFingerprint(fresh), now);
  return {
    ...applied,
    timelineAdded: applied.timelineAdded + loginsAdded.length,
    sshLogins: loginsAdded.map((e) => ({ user: e.fields.user ?? 'unknown' })),
    sshFailedInWindow: await countSshFailed(db, serverId, new Date(now.getTime() - windowMin * 60_000)),
  };
}

/** Groups a batch of events into problems and the timeline, all in one transaction. */
export async function recordEvents(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
  windowMin: number = DEFAULT_SSH_WINDOW_MIN,
): Promise<RecordResult> {
  try {
    // The transaction handle has the same query API as Db; one cast keeps both drivers working.
    return await (
      db as Db & { transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> }
    ).transaction((tx) => store(tx, serverId, events, now, windowMin));
  } catch (err) {
    throw new ProblemsError('EVENTS_STORE_FAILED', 'could not store events', { cause: err });
  }
}
