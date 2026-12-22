import { auditLog } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRepairerKit } from '../../test/repairer-kit.ts';
import type { RepairerKit } from '../../test/repairer-kit.ts';
import { insertProblemWithEvent } from '../noise/noise-fixtures.ts';
import { openRepair } from './repair-store.ts';

let k: RepairerKit;
afterEach(async () => {
  await k.t.close();
});

const used = async () => (await k.t.db.select().from(auditLog)).filter((r) => r.event === 'repairer.used');

describe('repairer read routes', () => {
  it('whoami says which key it is, by prefix only', async () => {
    k = await buildRepairerKit();
    const res = await k.call('GET', '/api/repairer/whoami');
    expect(res.json()).toEqual({ prefix: k.prefix });
  });

  it('queue lists the repairs waiting for Claude, and no others', async () => {
    k = await buildRepairerKit();
    const one = await insertProblemWithEvent(k.t.db, k.serverId);
    const two = await insertProblemWithEvent(k.t.db, k.serverId, { title: 'ERROR other' });
    await openRepair(k.t.db, k.serverId, one, 'panel', new Date(k.t.clock.now));
    const res = await k.call('GET', '/api/repairer/queue');
    expect(res.statusCode).toBe(200);
    const items = res.json<{ items: { problemId: string; state: string }[] }>().items;
    expect(items.map((i) => [i.problemId, i.state])).toEqual([[one, 'to-repair']]);
    expect(items.map((i) => i.problemId)).not.toContain(two);
  });

  it('gives the report of a problem, with marked data', async () => {
    k = await buildRepairerKit();
    const id = await insertProblemWithEvent(k.t.db, k.serverId, { title: 'ERROR report me' });
    const res = await k.call('GET', `/api/repairer/problems/${id}/report`);
    expect(res.statusCode).toBe(200);
    const body = res.json<{ problemId: string; text: string; truncated: boolean }>();
    expect(body.problemId).toBe(id);
    expect(body.text).toContain('ERROR report me');
    expect(body.text).toContain('<<<VIGIA-DATA');
  });

  it('says REPAIR_PROBLEM_NOT_FOUND for a problem that is not there or not an id', async () => {
    k = await buildRepairerKit();
    for (const id of [crypto.randomUUID(), 'nope']) {
      const res = await k.call('GET', `/api/repairer/problems/${id}/report`);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: 'REPAIR_PROBLEM_NOT_FOUND' });
    }
  });

  it('gives the week report', async () => {
    k = await buildRepairerKit();
    const res = await k.call('GET', '/api/repairer/week-report');
    expect(res.statusCode).toBe(200);
    expect(res.json<{ text: string }>().text).toContain('Informe de la semana');
  });

  it('audits every use with the route and the target, never the key', async () => {
    k = await buildRepairerKit();
    const id = await insertProblemWithEvent(k.t.db, k.serverId);
    await k.call('GET', `/api/repairer/problems/${id}/report`);
    await k.call('GET', '/api/repairer/whoami');
    const rows = await used();
    expect(rows.map((r) => [r.actor, r.target, r.detail])).toEqual([
      ['claude-repairer', id, { method: 'GET', label: 'GET /api/repairer/problems/:id/report' }],
      ['claude-repairer', null, { method: 'GET', label: 'GET /api/repairer/whoami' }],
    ]);
    expect(JSON.stringify(rows, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v))).not.toContain(k.key);
  });

  it('allows 60 calls a minute per key and then says REPAIRER_RATE_LIMITED', async () => {
    k = await buildRepairerKit();
    for (let i = 0; i < 60; i += 1) expect((await k.call('GET', '/api/repairer/whoami')).statusCode).toBe(200);
    const over = await k.call('GET', '/api/repairer/whoami');
    expect(over.statusCode).toBe(429);
    expect(over.json()).toMatchObject({ error: 'REPAIRER_RATE_LIMITED' });
    k.t.clock.now += 61_000;
    expect((await k.call('GET', '/api/repairer/whoami')).statusCode).toBe(200);
  });
});
