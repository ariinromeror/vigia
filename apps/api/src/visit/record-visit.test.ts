import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { servers, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { closeDb } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { recordVisit } from './record-visit.ts';

const T0 = Date.parse('2026-12-19T10:00:00Z');
const MIN = 60_000;

describe('recordVisit', () => {
  let db: Db;
  let serverId: string;
  let ana: string;
  let bruno: string;

  beforeEach(async () => {
    db = await createTestDb();
    const [server] = await db.select().from(servers);
    if (!server) throw new Error('test: no server');
    serverId = server.id;
    const rows = await db
      .insert(users)
      .values([
        { username: 'ana', passwordHash: 'x', totpSecretEnc: 'y' },
        { username: 'bruno', passwordHash: 'x', totpSecretEnc: 'y' },
      ])
      .returning();
    ana = rows[0]?.id ?? '';
    bruno = rows[1]?.id ?? '';
  });
  afterEach(async () => {
    await closeDb(db);
  });

  const visit = (userId: string, at: number) => recordVisit(db, { serverId, userId }, at);

  it('the first visit has no gap', async () => {
    expect(await visit(ana, T0)).toBeNull();
  });

  it('coming back after 10 minutes is the same visit', async () => {
    await visit(ana, T0);
    expect(await visit(ana, T0 + 10 * MIN)).toBeNull();
  });

  it('59 minutes is the same visit and 60 is a new one', async () => {
    await visit(ana, T0);
    expect(await visit(ana, T0 + 59 * MIN)).toBeNull();
    const gap = await visit(ana, T0 + 59 * MIN + 60 * MIN);
    expect(gap).toEqual({ from: new Date(T0 + 59 * MIN), to: new Date(T0 + 119 * MIN) });
  });

  it('the gap stays while the visit lasts', async () => {
    await visit(ana, T0);
    const first = await visit(ana, T0 + 120 * MIN);
    const later = await visit(ana, T0 + 160 * MIN);
    expect(first).toEqual({ from: new Date(T0), to: new Date(T0 + 120 * MIN) });
    expect(later).toEqual(first);
  });

  it('two openings at once share the same gap', async () => {
    await visit(ana, T0);
    const [a, b] = await Promise.all([visit(ana, T0 + 180 * MIN), visit(ana, T0 + 180 * MIN)]);
    expect(a).toEqual({ from: new Date(T0), to: new Date(T0 + 180 * MIN) });
    expect(b).toEqual(a);
  });

  it('a late clock never moves the visit back', async () => {
    await visit(ana, T0);
    await visit(ana, T0 + 120 * MIN);
    const late = await visit(ana, T0 + 30 * MIN);
    expect(late).toEqual({ from: new Date(T0), to: new Date(T0 + 120 * MIN) });
  });

  it('each user has their own clock', async () => {
    await visit(ana, T0);
    expect(await visit(bruno, T0 + 180 * MIN)).toBeNull();
    expect(await visit(ana, T0 + 180 * MIN)).not.toBeNull();
  });
});
