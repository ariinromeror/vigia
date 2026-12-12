import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from '../schema/auth.ts';
import { timelineEvents } from '../schema/timeline.ts';
import { closeTimelinePeriod, insertTimelineEvent } from './write.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup(): Promise<{ db: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db, serverId: server.id };
}

describe('timeline writes', () => {
  it('duplicate dedupe_key is ignored', async () => {
    const { db: d, serverId } = await setup();
    const e = { serverId, at: new Date(), kind: 'ssh-login', dedupeKey: 'same' };
    await insertTimelineEvent(d, e);
    await insertTimelineEvent(d, e);
    expect(await d.select().from(timelineEvents)).toHaveLength(1);
  });

  it('closeTimelinePeriod closes only the open row', async () => {
    const { db: d, serverId } = await setup();
    const t0 = new Date('2026-01-01T10:00:00Z');
    const closedAt = new Date('2026-01-01T11:00:00Z');
    const endedAt = new Date('2026-01-01T12:00:00Z');
    await insertTimelineEvent(d, { serverId, at: t0, endedAt: closedAt, kind: 'app-down', refId: 'container:a' });
    await insertTimelineEvent(d, { serverId, at: t0, kind: 'app-down', refId: 'container:a' });
    await insertTimelineEvent(d, { serverId, at: t0, kind: 'app-down', refId: 'container:b' });
    await closeTimelinePeriod(d, { serverId, kind: 'app-down', refId: 'container:a', endedAt });
    const rows = await d.select().from(timelineEvents);
    const byRef = (ref: string) => rows.filter((r) => r.refId === ref).map((r) => r.endedAt?.toISOString() ?? null).sort();
    expect(byRef('container:a')).toEqual([closedAt.toISOString(), endedAt.toISOString()]);
    expect(byRef('container:b')).toEqual([null]);
  });

  it('closing nothing is a no-op', async () => {
    const { db: d, serverId } = await setup();
    await closeTimelinePeriod(d, { serverId, kind: 'app-down', refId: 'container:x', endedAt: new Date() });
    expect(await d.select().from(timelineEvents)).toHaveLength(0);
  });
});
