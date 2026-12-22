import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appCards, backupRuns, closeDb, noiseRules, problems, repairs, servers, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { readRecap } from './visit-recap.ts';

const at = (hhmm: string) => new Date(`2026-12-19T${hhmm}:00Z`);
const GAP = { from: at('10:00'), to: at('18:00') };

describe('readRecap', () => {
  let db: Db;
  let serverId: string;
  let fp = 0;

  beforeEach(async () => {
    db = await createTestDb();
    const [server] = await db.select().from(servers);
    if (!server) throw new Error('test: no server');
    serverId = server.id;
  });
  afterEach(async () => {
    await closeDb(db);
  });

  const event = (kind: string, when: Date, over: Partial<typeof timelineEvents.$inferInsert> = {}) =>
    db.insert(timelineEvents).values({ serverId, kind, at: when, ...over });
  const down = (when: string, app: string | null = 'web') =>
    event('app-down', at(when), { appName: app, subject: app });
  const action = (when: string, app: string, what: 'stop' | 'start' | 'restart') =>
    event('action', at(when), { appName: app, data: { action: what, user: 'ana' } });
  const problem = (over: Partial<typeof problems.$inferInsert> = {}) => {
    fp += 1;
    return db.insert(problems).values({
      serverId,
      fingerprint: `fp-${String(fp)}`,
      source: 'container',
      kind: 'app-error',
      title: 'Boom',
      sample: 's',
      count: 1,
      firstSeen: at('12:00'),
      lastSeen: at('12:00'),
      ...over,
    });
  };
  const backup = (status: string, when: string, sid = serverId) =>
    db.insert(backupRuns).values({ serverId: sid, status, startedAt: at(when), finishedAt: at(when) });
  const read = () => readRecap(db, serverId, GAP);

  it('counts what happened inside the gap only', async () => {
    await down('09:59');
    await down('10:00');
    await down('14:00');
    await down('18:00');
    await event('internet-outage', at('09:00'));
    await event('internet-outage', at('11:00'));
    await problem({ firstSeen: at('08:00'), lastSeen: at('08:00') });
    await problem({ firstSeen: at('13:00') });
    await backup('ok', '09:00');
    await backup('ok', '12:00');
    const r = await read();
    expect(r).toMatchObject({ downs: 2, outages: 1, problems: 1, backupsOk: 1 });
    expect(r.from).toBe(GAP.from.toISOString());
    expect(r.to).toBe(GAP.to.toISOString());
  });

  it('a test app never counts', async () => {
    await db.insert(appCards).values({ serverId, appName: 'sample', kind: 'test' });
    await down('12:00', 'sample');
    await down('12:05', 'real-app');
    expect((await read()).downs).toBe(1);
  });

  it('an app the user stopped is not an outage', async () => {
    await action('10:00', 'web', 'stop');
    await down('10:01', 'web');
    await down('10:20', 'web');
    expect((await read()).downs).toBe(0);
  });

  it('a crash after a restart by the user counts', async () => {
    await action('10:00', 'web', 'restart');
    await down('11:00', 'web');
    expect((await read()).downs).toBe(1);
  });

  it('a stop on one app does not hide a crash of another', async () => {
    await action('10:00', 'web', 'stop');
    await down('10:01', 'api');
    expect((await read()).downs).toBe(1);
  });

  it('muted, startup and test problems do not count', async () => {
    const [rule] = await db
      .insert(noiseRules)
      .values({ serverId, source: 'container', subject: 'web', pattern: 'x', reason: 'noise', proposedBy: 'ana' })
      .returning();
    await problem({ isTest: true });
    await problem({ startupOnly: true });
    await problem({ mutedBy: rule?.id ?? null });
    await problem();
    expect((await read()).problems).toBe(1);
  });

  it('a problem that came back counts once', async () => {
    await problem({ firstSeen: at('11:00'), reopenedAt: at('15:00'), reopenCount: 1 });
    await problem({ firstSeen: at('08:00'), reopenedAt: at('16:00'), status: 'resolved' });
    expect((await read()).problems).toBe(2);
  });

  it('the three backup states are counted apart', async () => {
    await backup('ok', '11:00');
    await backup('ok', '12:00');
    await backup('local_only', '13:00');
    await backup('failed', '14:00');
    expect(await read()).toMatchObject({ backupsOk: 2, backupsLocal: 1, backupsFailed: 1 });
  });

  const repairOf = async (state: string, closed: string | null, failReason: string | null = null, over: Partial<typeof problems.$inferInsert> = {}) => {
    fp += 1;
    const [row] = await db
      .insert(problems)
      .values({ serverId, fingerprint: `fp-${String(fp)}`, source: 'container', kind: 'app-error', title: 'Boom', sample: 's', count: 1, firstSeen: at('08:00'), lastSeen: at('08:00'), ...over })
      .returning();
    await db.insert(repairs).values({
      serverId, problemId: row?.id ?? '', state, origin: 'repairer', problemOpenedAt: at('08:00'),
      appliedAt: at('09:00'), closedAt: closed === null ? null : at(closed), failReason,
    });
  };

  it('counts the repairs that got to repaired and the ones where the problem came back, inside the gap', async () => {
    await repairOf('repaired', '12:00');
    await repairOf('repaired', '13:00');
    await repairOf('repaired', '09:00');
    await repairOf('failed', '14:00', 'came-back');
    await repairOf('failed', '15:00', 'timeout');
    await repairOf('watching', null);
    expect(await read()).toMatchObject({ repaired: 2, cameBack: 1 });
  });

  it('a repair of a problem a rule muted does not count as repaired', async () => {
    const [rule] = await db
      .insert(noiseRules)
      .values({ serverId, source: 'container', subject: 'web', pattern: 'x', reason: 'noise', proposedBy: 'ana' })
      .returning();
    await repairOf('repaired', '12:00', null, { mutedBy: rule?.id ?? null });
    expect((await read()).repaired).toBe(0);
  });

  it('another server is never counted', async () => {
    const [other] = await db.insert(servers).values({ name: 'other' }).returning();
    const otherId = other?.id ?? '';
    await db.insert(timelineEvents).values({ serverId: otherId, kind: 'app-down', at: at('12:00'), appName: 'x' });
    await backup('ok', '12:00', otherId);
    expect(await read()).toMatchObject({ downs: 0, backupsOk: 0 });
  });
});
