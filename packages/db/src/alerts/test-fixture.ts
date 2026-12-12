import type { AlertInput } from '@vigia/shared';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from '../schema/index.ts';

export const T0 = new Date('2026-12-12T10:00:00Z');
export const min = (n: number) => new Date(T0.getTime() + n * 60_000);

let current: Db | undefined;

/** A fresh in-memory database with the seeded server; call `closeCurrent` in afterEach. */
export async function setup(): Promise<{ d: Db; serverId: string }> {
  current = await createDb({ nodeEnv: 'test' });
  await runMigrations(current);
  const [server] = await current.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { d: current, serverId: server.id };
}

export async function closeCurrent(): Promise<void> {
  if (current) await closeDb(current);
  current = undefined;
}

export const down = (extra: Partial<AlertInput> = {}): AlertInput => ({
  rule: 'app-down',
  subject: 'web',
  app: 'web',
  vars: {},
  url: '/apps/web',
  ...extra,
});
