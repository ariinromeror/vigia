import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { errorEvents, insertTimelineEvent, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { countMuted } from '../../noise/noise-store.ts';
import { applyGroups } from './apply-groups.ts';
import type { ApplyResult } from './apply-groups.ts';

const DEFAULT_SSH_WINDOW_MIN = 10;

/** What a stored batch tells the alert producers. */
export interface RecordResult extends ApplyResult {
  /** New SSH logins of this batch: only the user, never the address; `newDevice` = address not seen before. */
  sshLogins: { user: string; newDevice: boolean }[];
  /** SSH failures stored in the last `windowMin` minutes (not only this batch). */
  sshFailedInWindow: number;
}
import { ProblemsError } from './errors.ts';
import { LOUD_CONTEXT } from './event-context.ts';
import type { EventContext } from './event-context.ts';
import { clampAt, groupByFingerprint } from './group-events.ts';
import type { TimedEvent } from './group-events.ts';
import { mutedHits } from './muted-hits.ts';
import { classifyEvent } from './quiet-flags.ts';

/** True when the timeline has no earlier SSH login of this user from this address. */
async function isNewSshDevice(db: Db, serverId: string, e: RawEvent): Promise<boolean> {
  const ip = e.fields.ip;
  if (!ip) return true;
  const [earlier] = await db
    .select({ id: timelineEvents.id })
    .from(timelineEvents)
    .where(
      and(
        eq(timelineEvents.serverId, serverId),
        eq(timelineEvents.kind, 'ssh-login'),
        eq(timelineEvents.subject, e.fields.user ?? ''),
        sql`${timelineEvents.data}->>'ip' = ${ip}`,
        lt(timelineEvents.at, new Date(e.at)),
      ),
    )
    .limit(1);
  return earlier === undefined;
}

/** SSH logins are not problems: they only go to the timeline. Returns the new ones. */
async function recordLogins(
  db: Db,
  serverId: string,
  logins: RawEvent[],
): Promise<{ event: RawEvent; newDevice: boolean }[]> {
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
  const added: { event: RawEvent; newDevice: boolean }[] = [];
  const pairs = new Set<string>();
  for (const e of logins) {
    if (known.has(e.key)) continue;
    known.add(e.key);
    // Two logins of one pair in the same batch ring once, even when they arrive out of order.
    const pair = `${e.fields.user ?? ''}\n${e.fields.ip ?? ''}`;
    const newDevice = (await isNewSshDevice(db, serverId, e)) && !(e.fields.ip && pairs.has(pair));
    pairs.add(pair);
    await insertTimelineEvent(db, {
      serverId,
      at: new Date(e.at),
      kind: 'ssh-login',
      subject: e.fields.user ?? null,
      dedupeKey: e.key,
      data: e.fields.ip ? { ip: e.fields.ip } : {},
    });
    added.push({ event: e, newDevice });
  }
  return added;
}

/** Keeps only events whose key is not stored yet (and the first of repeats inside the batch). */
async function onlyNewEvents(
  db: Db,
  serverId: string,
  events: RawEvent[],
  now: Date,
  context: EventContext,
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
    const at = clampAt(event.at, now);
    fresh.push({ event, at, quiet: classifyEvent(event, at, context) });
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
  context: EventContext,
): Promise<RecordResult> {
  const logins = events.filter((e) => e.kind === 'ssh-login');
  const errors = events.filter((e) => e.kind !== 'ssh-login');
  const loginsAdded = await recordLogins(db, serverId, logins);
  const fresh = await onlyNewEvents(db, serverId, errors, now, context);
  const applied = await applyGroups(db, serverId, groupByFingerprint(fresh), now);
  await countMuted(db, mutedHits(fresh));
  return {
    ...applied,
    timelineAdded: applied.timelineAdded + loginsAdded.length,
    sshLogins: loginsAdded.map((l) => ({ user: l.event.fields.user ?? 'unknown', newDevice: l.newDevice })),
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
  context: EventContext = LOUD_CONTEXT,
): Promise<RecordResult> {
  try {
    // The transaction handle has the same query API as Db; one cast keeps both drivers working.
    return await (
      db as Db & { transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> }
    ).transaction((tx) => store(tx, serverId, events, now, windowMin, context));
  } catch (err) {
    throw new ProblemsError('EVENTS_STORE_FAILED', 'could not store events', { cause: err });
  }
}
