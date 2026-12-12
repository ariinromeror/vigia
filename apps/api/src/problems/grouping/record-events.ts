import { and, eq, inArray } from 'drizzle-orm';
import { errorEvents, insertTimelineEvent, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { applyGroups } from './apply-groups.ts';
import type { ApplyResult } from './apply-groups.ts';
import { ProblemsError } from './errors.ts';
import { clampAt, groupByFingerprint } from './group-events.ts';
import type { TimedEvent } from './group-events.ts';

/** SSH logins are not problems: they only go to the timeline. Returns how many were new. */
async function recordLogins(db: Db, serverId: string, logins: RawEvent[]): Promise<number> {
  if (logins.length === 0) return 0;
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
  let added = 0;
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
    added += 1;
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

async function store(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
): Promise<ApplyResult> {
  const logins = events.filter((e) => e.kind === 'ssh-login');
  const errors = events.filter((e) => e.kind !== 'ssh-login');
  const loginsAdded = await recordLogins(db, serverId, logins);
  const fresh = await onlyNewEvents(db, serverId, errors, now);
  const applied = await applyGroups(db, serverId, groupByFingerprint(fresh), now);
  return {
    changedProblemIds: applied.changedProblemIds,
    timelineAdded: applied.timelineAdded + loginsAdded,
  };
}

/** Groups a batch of events into problems and the timeline, all in one transaction. */
export async function recordEvents(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
): Promise<ApplyResult> {
  try {
    // The transaction handle has the same query API as Db; one cast keeps both drivers working.
    return await (
      db as Db & { transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> }
    ).transaction((tx) => store(tx, serverId, events, now));
  } catch (err) {
    throw new ProblemsError('EVENTS_STORE_FAILED', 'could not store events', { cause: err });
  }
}
