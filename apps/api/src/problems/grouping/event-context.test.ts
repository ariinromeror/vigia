import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appCards, closeDb, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import type { AppInfo, AppKind, RawEvent } from '@vigia/shared';
import { createTestDb } from '../../../test/db.ts';
import { insertRule } from '../../noise/noise-fixtures.ts';
import { createLatestStore } from '../../ingest/latest-store.ts';
import type { LatestStore } from '../../ingest/latest-store.ts';
import { loadEventContext, LOUD_CONTEXT } from './event-context.ts';
import { NO_STARTUP } from './startup-windows.ts';

let db: Db;
let serverId: string;
let latest: LatestStore;
const errors: string[] = [];
const log = { error: (_obj: { err: unknown }, msg: string) => errors.push(msg) };

beforeEach(async () => {
  db = await createTestDb();
  const [row] = await db.select().from(servers);
  if (!row) throw new Error('test: no server');
  serverId = row.id;
  latest = createLatestStore();
  errors.length = 0;
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const app = (name: string, kind: AppKind): AppInfo => ({
  name,
  image: 'img',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 0,
  startedAt: null,
  cpuPct: null,
  memBytes: null,
  card: { ...DEFAULT_APP_CARD, kind },
});
const snapshot = (...apps: AppInfo[]) => {
  latest.setApps({ at: '2026-12-11T10:00:00.000Z', apps });
};
const card = (appName: string, kind: AppKind) => db.insert(appCards).values({ serverId, appName, kind });
const shopError: RawEvent = {
  key: 'k',
  at: '2026-12-11T10:00:00.000Z',
  source: 'container',
  kind: 'app-error',
  app: 'shop',
  unit: null,
  message: 'ERROR boom',
  fields: {},
};
const load = () => loadEventContext({ db, serverId, latest, anchors: NO_STARTUP }, log);

describe('loadEventContext', () => {
  it('knows a test app from the latest snapshot', async () => {
    snapshot(app('sample', 'test'), app('shop', 'real'));
    const context = await load();
    expect(context.isTestApp('sample')).toBe(true);
    expect(context.isTestApp('shop')).toBe(false);
  });

  it('knows a test app that is gone from the snapshot by its saved card', async () => {
    await card('old-sample', 'test');
    snapshot(app('shop', 'real'));
    expect((await load()).isTestApp('old-sample')).toBe(true);
  });

  it('believes the snapshot over an older saved card', async () => {
    await card('shop', 'test');
    snapshot(app('shop', 'real'));
    expect((await load()).isTestApp('shop')).toBe(false);
  });

  it('an app without a card, or a journal event, is not test', async () => {
    const context = await load();
    expect(context.isTestApp('unknown')).toBe(false);
    expect(context.isTestApp(null)).toBe(false);
  });

  it('counts every app as real and logs when the database fails', async () => {
    snapshot(app('sample', 'test'));
    await closeDb(db);
    const context = await load();
    expect(context.isTestApp('sample')).toBe(false);
    expect(errors).toHaveLength(2);
  });

  it('mutes nothing and logs when the noise rules cannot be read', async () => {
    await insertRule(db, serverId);
    const context = await load();
    expect(context.muteRuleFor(shopError)).not.toBeNull();
    await closeDb(db);
    const failed = await load();
    expect(failed.muteRuleFor(shopError)).toBeNull();
    expect(errors).toContain('events: could not load noise rules, muting nothing');
  });

  it('asks the startup window', async () => {
    const at = new Date('2026-12-11T10:00:00.000Z');
    const anchors = { bootAt: new Date(0), vigiaStartAt: at };
    const context = await loadEventContext({ db, serverId, latest, anchors }, log);
    expect(context.inStartup(at)).toBe(true);
  });

  it('mutes nothing when there are no active rules', async () => {
    await insertRule(db, serverId, { status: 'proposed' });
    await insertRule(db, serverId, { status: 'removed' });
    expect((await load()).muteRuleFor(shopError)).toBeNull();
  });

  it('gives the id of the first rule, by creation time, that matches', async () => {
    const t = Date.parse('2026-12-11T10:00:00.000Z');
    await insertRule(db, serverId, { subject: 'blog', createdAt: new Date(t - 1) });
    const first = await insertRule(db, serverId, { pattern: 'ERROR *', createdAt: new Date(t) });
    await insertRule(db, serverId, { createdAt: new Date(t + 1) });
    expect((await load()).muteRuleFor(shopError)).toBe(first);
  });

  it('does not mute an event of another app or another text', async () => {
    await insertRule(db, serverId);
    const context = await load();
    expect(context.muteRuleFor({ ...shopError, app: 'blog' })).toBeNull();
    expect(context.muteRuleFor({ ...shopError, message: 'ERROR other' })).toBeNull();
  });
});

it('LOUD_CONTEXT marks nothing', () => {
  expect(LOUD_CONTEXT.isTestApp('sample')).toBe(false);
  expect(LOUD_CONTEXT.inStartup(new Date())).toBe(false);
});
