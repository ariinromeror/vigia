import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb, internetOutages, runMigrations, servers, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createOutageTracker } from './outages.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup() {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  let t = Date.parse('2026-01-01T10:00:00Z');
  const clock = { now: () => new Date(t), advance: (s: number) => void (t += s * 1000) };
  const make = () => createOutageTracker({ db: db as Db, serverId: server.id, now: clock.now });
  return { db, serverId: server.id, clock, make };
}

describe('outage tracker', () => {
  it('one failed probe is not an outage', async () => {
    const { db: d, make } = await setup();
    const tracker = make();
    await tracker.onProbe(false);
    expect(await d.select().from(internetOutages)).toHaveLength(0);
  });

  it('two failed probes open an outage at the first failure', async () => {
    const { db: d, clock, make } = await setup();
    const tracker = make();
    const first = clock.now();
    await tracker.onProbe(false);
    clock.advance(15);
    await tracker.onProbe(false);
    const rows = await d.select().from(internetOutages);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.startedAt).toEqual(first);
    expect(rows[0]?.endedAt).toBeNull();
  });

  it('a success between failures resets the count', async () => {
    const { db: d, make } = await setup();
    const tracker = make();
    await tracker.onProbe(false);
    await tracker.onProbe(true);
    await tracker.onProbe(false);
    expect(await d.select().from(internetOutages)).toHaveLength(0);
  });

  it('success closes it with duration', async () => {
    const { db: d, clock, make } = await setup();
    const tracker = make();
    await tracker.onProbe(false);
    clock.advance(15);
    await tracker.onProbe(false);
    clock.advance(45);
    await tracker.onProbe(true);
    const [row] = await d.select().from(internetOutages);
    expect(row?.endedAt).toEqual(clock.now());
    expect((row?.endedAt?.getTime() ?? 0) - (row?.startedAt.getTime() ?? 0)).toBe(60_000);
  });

  it('restart continues an open outage', async () => {
    const { db: d, serverId, clock, make } = await setup();
    const startedAt = clock.now();
    await d.insert(internetOutages).values({ serverId, startedAt });
    clock.advance(120);
    const tracker = make();
    await tracker.onProbe(false);
    expect(await d.select().from(internetOutages)).toHaveLength(1);
    await tracker.onProbe(true);
    const rows = await d.select().from(internetOutages);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.endedAt).toEqual(clock.now());
  });

  it('outage opens and closes internet-outage', async () => {
    const { db: d, clock, make } = await setup();
    const tracker = make();
    const first = clock.now();
    await tracker.onProbe(false);
    clock.advance(15);
    await tracker.onProbe(false);
    const [outage] = await d.select().from(internetOutages);
    const [opened] = await d.select().from(timelineEvents);
    expect(opened).toMatchObject({ kind: 'internet-outage', refId: outage?.id, at: first, endedAt: null });
    clock.advance(45);
    await tracker.onProbe(true);
    const rows = await d.select().from(timelineEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.endedAt).toEqual(clock.now());
  });
});
