import { afterEach, describe, expect, it } from 'vitest';
import type { AuditEvent } from '@vigia/shared';
import { closeCurrent, min, setup, T0 } from '../alerts/test-fixture.ts';
import type { Db } from '../client.ts';
import { listAudit } from './list-audit.ts';
import { writeAudit } from './write-audit.ts';

afterEach(closeCurrent);

const q = (o: Partial<{ kind: 'access' | 'action' | 'settings' | 'problem'; range: 'today' | '7d' | '30d' | 'all'; page: number }> = {}) => ({
  range: 'all' as const,
  page: 1,
  ...o,
});

async function add(d: Db, serverId: string, event: AuditEvent, at: Date, actor = 'arin') {
  await writeAudit(d, serverId, { actor, event, target: null, detail: {}, device: null, result: 'ok' }, at);
}

describe('listAudit', () => {
  it('newest first', async () => {
    const { d, serverId } = await setup();
    await add(d, serverId, 'login.ok', min(1), 'first');
    await add(d, serverId, 'logout', min(3), 'third');
    await add(d, serverId, 'login.failed', min(2), 'second');
    const { entries } = await listAudit(d, serverId, q(), T0);
    expect(entries.map((e) => e.actor)).toEqual(['third', 'second', 'first']);
    expect(typeof entries[0]?.id).toBe('string');
    expect(entries[0]).toMatchObject({ kind: 'access', event: 'logout', at: min(3).toISOString() });
  });

  it('filters by kind', async () => {
    const { d, serverId } = await setup();
    await add(d, serverId, 'login.ok', min(1));
    await add(d, serverId, 'action.done', min(2));
    const { entries, total } = await listAudit(d, serverId, q({ kind: 'action' }), T0);
    expect(entries.map((e) => e.event)).toEqual(['action.done']);
    expect(total).toBe(1);
  });

  it('today range', async () => {
    const { d, serverId } = await setup();
    const now = new Date('2026-12-12T10:00:00Z');
    await add(d, serverId, 'login.ok', new Date('2026-12-11T23:59:00Z'), 'yesterday');
    await add(d, serverId, 'login.ok', new Date('2026-12-12T00:00:00Z'), 'today');
    const { entries } = await listAudit(d, serverId, q({ range: 'today' }), now);
    expect(entries.map((e) => e.actor)).toEqual(['today']);
  });

  it('7d and 30d ranges cut by age', async () => {
    const { d, serverId } = await setup();
    const day = 24 * 3600_000;
    await add(d, serverId, 'login.ok', new Date(T0.getTime() - 3 * day), 'three');
    await add(d, serverId, 'login.ok', new Date(T0.getTime() - 10 * day), 'ten');
    await add(d, serverId, 'login.ok', new Date(T0.getTime() - 40 * day), 'forty');
    const names = async (range: '7d' | '30d' | 'all') =>
      (await listAudit(d, serverId, q({ range }), T0)).entries.map((e) => e.actor);
    expect(await names('7d')).toEqual(['three']);
    expect(await names('30d')).toEqual(['three', 'ten']);
    expect(await names('all')).toHaveLength(3);
  });

  it('page 2 has the next 10', async () => {
    const { d, serverId } = await setup();
    for (let i = 0; i < 12; i++) await add(d, serverId, 'login.ok', min(i), `n${String(i)}`);
    const p1 = await listAudit(d, serverId, q(), T0);
    const p2 = await listAudit(d, serverId, q({ page: 2 }), T0);
    expect(p1.entries).toHaveLength(10);
    expect(p2.entries.map((e) => e.actor)).toEqual(['n1', 'n0']);
  });

  it('total counts all matches', async () => {
    const { d, serverId } = await setup();
    for (let i = 0; i < 12; i++) await add(d, serverId, 'login.ok', min(i));
    const { entries, total } = await listAudit(d, serverId, q(), T0);
    expect(entries).toHaveLength(10);
    expect(total).toBe(12);
  });
});
