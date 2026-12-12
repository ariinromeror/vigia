import { afterEach, describe, expect, it } from 'vitest';
import { RULES } from '@vigia/shared';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { alertRules, servers } from '../schema/index.ts';
import { getRuleConfig } from './rule-config.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup(): Promise<{ d: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { d: db, serverId: server.id };
}

describe('getRuleConfig', () => {
  it('returns the defaults when nothing is saved', async () => {
    const { d, serverId } = await setup();
    expect(await getRuleConfig(d, serverId, 'disk-high')).toEqual({
      id: 'disk-high',
      enabled: true,
      params: RULES['disk-high'].defaults,
    });
  });

  it('merges saved numbers over the defaults', async () => {
    const { d, serverId } = await setup();
    await d
      .insert(alertRules)
      .values({ serverId, ruleId: 'disk-high', enabled: false, params: { limitPct: 92 } });
    expect(await getRuleConfig(d, serverId, 'disk-high')).toEqual({
      id: 'disk-high',
      enabled: false,
      params: { limitPct: 92, silenceMin: 360 },
    });
  });
});
