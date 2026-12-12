import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from '../schema/auth.ts';
import { addExplainRequest, takeExplainRequests } from './requests.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});
const now = new Date('2026-12-13T10:00:00Z');

async function setup() {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}

describe('explain requests', () => {
  it('keeps one request per fingerprint and language', async () => {
    const { d, serverId } = await setup();
    await addExplainRequest(d, serverId, { fingerprint: 'a', lang: 'en' }, now);
    await addExplainRequest(d, serverId, { fingerprint: 'a', lang: 'en' }, now);
    await addExplainRequest(d, serverId, { fingerprint: 'a', lang: 'es' }, now);
    expect(await takeExplainRequests(d, serverId, now)).toEqual([
      { fingerprint: 'a', lang: 'en' },
      { fingerprint: 'a', lang: 'es' },
    ]);
  });

  it('empties the list once taken', async () => {
    const { d, serverId } = await setup();
    await addExplainRequest(d, serverId, { fingerprint: 'a', lang: 'en' }, now);
    await takeExplainRequests(d, serverId, now);
    expect(await takeExplainRequests(d, serverId, now)).toEqual([]);
  });
});
