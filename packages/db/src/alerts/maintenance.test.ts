import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { maintenanceWindows, servers } from '../schema/index.ts';
import { activeMaintenance } from './maintenance.ts';

let db: Db | undefined;
const T0 = new Date('2026-12-12T10:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

describe('activeMaintenance', () => {
  it('lists only open windows that cover now, with ISO dates', async () => {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    if (!server) throw new Error('test: seeded server is missing');
    const serverId = server.id;
    await db.insert(maintenanceWindows).values([
      { serverId, scope: 'all', startsAt: min(-5), endsAt: min(25) },
      { serverId, scope: 'past', startsAt: min(-60), endsAt: min(-30) },
      { serverId, scope: 'future', startsAt: min(30), endsAt: min(60) },
      { serverId, scope: 'closed', startsAt: min(-5), endsAt: min(25), endedAt: min(-1) },
    ]);
    const rows = await activeMaintenance(db, serverId, T0);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      scope: 'all',
      startsAt: min(-5).toISOString(),
      endsAt: min(25).toISOString(),
      endedAt: null,
    });
  });
});
