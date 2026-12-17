import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { appCards, closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { createTestDb } from '../../test/db.ts';
import { ensureServer } from '../metrics/ensure-server.ts';
import { createAppCardSync } from './sync-app-cards.ts';

const T0 = Date.parse('2026-12-11T10:00:00Z');
let db: Db;
let serverId: string;
let time = T0;
const clock = () => time;

beforeEach(async () => {
  time = T0;
  db = await createTestDb();
  serverId = await ensureServer(db, 'test');
});
afterEach(async () => {
  await closeDb(db);
});

const app = (name: string, card: Partial<AppInfo['card']> = {}): AppInfo => ({
  name,
  image: 'img',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 0,
  startedAt: null,
  cpuPct: null,
  memBytes: null,
  card: { ...DEFAULT_APP_CARD, ...card },
});

const full = {
  name: 'My shop',
  aboutEs: 'Vende cosas.',
  aboutEn: 'Sells things.',
  kind: 'real' as const,
  group: 'Casa',
  repo: 'someone/shop',
};

const rows = () => db.select().from(appCards).orderBy(appCards.appName);

describe('createAppCardSync', () => {
  it('first sync writes every card', async () => {
    await createAppCardSync(db, serverId, clock).sync([app('shop', full), app('web')]);
    expect(await rows()).toEqual([
      {
        serverId,
        appName: 'shop',
        displayName: 'My shop',
        aboutEs: 'Vende cosas.',
        aboutEn: 'Sells things.',
        kind: 'real',
        groupName: 'Casa',
        repo: 'someone/shop',
        manageable: true,
        updatedAt: new Date(T0),
      },
      expect.objectContaining({ appName: 'web', displayName: null, kind: 'real' }),
    ]);
  });

  it('the same cards again write nothing', async () => {
    const cards = createAppCardSync(db, serverId, clock);
    await cards.sync([app('web')]);
    time = T0 + 60_000;
    await cards.sync([app('web')]);
    expect((await rows())[0]?.updatedAt).toEqual(new Date(T0));
  });

  it('a changed card is updated', async () => {
    const cards = createAppCardSync(db, serverId, clock);
    await cards.sync([app('web'), app('other')]);
    time = T0 + 60_000;
    await cards.sync([app('web', { kind: 'test' }), app('other')]);
    expect(await rows()).toMatchObject([
      { appName: 'other', kind: 'real', updatedAt: new Date(T0) },
      { appName: 'web', kind: 'test', updatedAt: new Date(T0 + 60_000) },
    ]);
  });

  it('a failed write throws a named error', async () => {
    await db.execute(sql`drop table app_cards`);
    await expect(createAppCardSync(db, serverId, clock).sync([app('web')])).rejects.toMatchObject({
      name: 'AppCardsError',
      code: 'APP_CARDS_WRITE_FAILED',
    });
  });
});
