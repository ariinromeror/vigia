import { eq } from 'drizzle-orm';
import { afterEach, expect, it } from 'vitest';
import {
  closeDb,
  createDb,
  insertTimelineEvent,
  maintenanceWindows,
  runMigrations,
  servers,
  timelineEvents,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { closeEndedMaintenance } from './close-ended-maintenance.ts';

const NOW = new Date('2026-12-12T10:00:00Z');
const at = (min: number) => new Date(NOW.getTime() + min * 60_000);
let current: Db | undefined;
afterEach(async () => {
  if (current) await closeDb(current);
  current = undefined;
});

async function setup(endsInMin: number) {
  current = await createDb({ nodeEnv: 'test' });
  await runMigrations(current);
  const [server] = await current.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  const [row] = await current
    .insert(maintenanceWindows)
    .values({ serverId: server.id, scope: 'web', startsAt: at(-60), endsAt: at(endsInMin) })
    .returning();
  if (!row) throw new Error('test: window insert returned no row');
  await insertTimelineEvent(current, {
    serverId: server.id,
    at: at(-60),
    kind: 'maintenance',
    subject: 'web',
    refId: row.id,
  });
  return { db: current, serverId: server.id, id: row.id };
}

it('ended maintenance is closed with its end time', async () => {
  const { db, serverId, id } = await setup(-5);
  await closeEndedMaintenance(db, serverId, NOW);
  const [win] = await db.select().from(maintenanceWindows).where(eq(maintenanceWindows.id, id));
  expect(win?.endedAt).toEqual(at(-5));
  const [period] = await db.select().from(timelineEvents).where(eq(timelineEvents.refId, id));
  expect(period?.endedAt).toEqual(at(-5));
});

it('a window still running is not touched', async () => {
  const { db, serverId, id } = await setup(30);
  await closeEndedMaintenance(db, serverId, NOW);
  const [win] = await db.select().from(maintenanceWindows).where(eq(maintenanceWindows.id, id));
  expect(win?.endedAt).toBeNull();
  const [period] = await db.select().from(timelineEvents).where(eq(timelineEvents.refId, id));
  expect(period?.endedAt).toBeNull();
});
