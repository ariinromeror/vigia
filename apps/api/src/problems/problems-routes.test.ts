import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { noiseRules } from '@vigia/db';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';
import { ORIGIN } from '../../test/app.ts';
import { auditRows } from '../../test/audit-rows.ts';

interface Page {
  items: { id: string; title: string; status: string }[];
  total: number;
  page: number;
  pageSize: number;
}

describe('problems routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const list = async (qs = ''): Promise<Page> => (await k.send('GET', `/api/problems${qs}`)).json<Page>();

  const seedOnePerScope = async () => {
    const [rule] = await k.t.db
      .insert(noiseRules)
      .values({ serverId: k.serverId, source: 'container', subject: 'web', pattern: '*', reason: 'known noise', proposedBy: 'test' })
      .returning();
    return seedScopes(rule?.id ?? null);
  };
  const seedScopes = async (ruleId: string | null) => ({
    real: await k.seed({ title: 'real' }),
    test: await k.seed({ title: 'test', isTest: true }),
    startup: await k.seed({ title: 'startup', startupOnly: true }),
    muted: await k.seed({ title: 'muted', mutedBy: ruleId }),
  });

  it('the list shows real problems by default', async () => {
    const ids = await seedOnePerScope();
    const byDefault = await list();
    expect(byDefault.items.map((p) => p.id)).toStrictEqual([ids.real]);
    expect(byDefault.total).toBe(1);
    expect((await list('?scope=test')).items.map((p) => p.id)).toStrictEqual([ids.test]);
  });

  it('a problem says its scope', async () => {
    const ids = await seedOnePerScope();
    for (const [scope, id] of Object.entries(ids)) {
      const res = await k.send('GET', `/api/problems/${id}`);
      expect(res.json()).toMatchObject({
        scope,
        mutedReason: scope === 'muted' ? 'known noise' : null,
      });
      expect((await list(`?scope=${scope}`)).items).toMatchObject([{ id, scope }]);
    }
  });

  it('filters by app, source, status and dates', async () => {
    const a = await k.seed({ title: 'A', apps: ['web'], lastSeen: new Date('2026-12-05T00:00:00Z') });
    const b = await k.seed({ title: 'B', source: 'journal', kind: 'system-error', status: 'resolved' });
    await k.seed({ title: 'C', apps: ['api'] });
    expect((await list('?app=web')).items.map((p) => p.id)).toStrictEqual([a]);
    expect((await list('?source=journal')).items.map((p) => p.id)).toStrictEqual([b]);
    expect((await list('?status=resolved')).items.map((p) => p.id)).toStrictEqual([b]);
    const dated = await list('?from=2026-12-04T00:00:00.000Z&to=2026-12-06T00:00:00.000Z');
    expect(dated.items.map((p) => p.id)).toStrictEqual([a]);
    expect((await list()).total).toBe(3);
  });

  it('orders by last seen, newest first', async () => {
    const old = await k.seed({ lastSeen: new Date('2026-12-01T00:00:00Z') });
    const fresh = await k.seed({ lastSeen: new Date('2026-12-09T00:00:00Z') });
    expect((await list()).items.map((p) => p.id)).toStrictEqual([fresh, old]);
  });

  it('search escapes percent', async () => {
    await k.seed({ title: 'Disk 100% full' });
    await k.seed({ title: 'Disk 1000 full' });
    await k.seed({ title: 'x', sample: 'Boom_here' });
    expect((await list('?q=100%25')).items.map((p) => p.title)).toStrictEqual(['Disk 100% full']);
    expect((await list('?q=boom_')).items.map((p) => p.title)).toStrictEqual(['x']);
    expect((await list('?q=BOOM')).total).toBe(1);
  });

  it('pages of 25', async () => {
    for (let i = 0; i < 27; i++) await k.seed({ lastSeen: new Date(Date.UTC(2026, 11, 1, 0, i)) });
    const first = await list();
    expect([first.items.length, first.total, first.page, first.pageSize]).toStrictEqual([25, 27, 1, 25]);
    expect((await list('?page=2')).items).toHaveLength(2);
  });

  it('invalid query is 400 PROBLEM_INVALID', async () => {
    const res = await k.send('GET', '/api/problems?status=bogus');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'PROBLEM_INVALID' });
  });

  it('requires session (401)', async () => {
    const res = await k.send('GET', '/api/problems', undefined, {});
    expect(res.statusCode).toBe(401);
    expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
  });

  it('detail answers 404 PROBLEM_NOT_FOUND for unknown or malformed ids', async () => {
    for (const id of ['00000000-0000-4000-8000-000000000000', 'nope']) {
      const res = await k.send('GET', `/api/problems/${id}`);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ error: 'PROBLEM_NOT_FOUND' });
    }
  });

  it('detail has sample, reopen data and hasNote false', async () => {
    const id = await k.seed({ sample: 'the sample' });
    const res = await k.send('GET', `/api/problems/${id}`);
    expect(res.json()).toMatchObject({ id, sample: 'the sample', resolvedAt: null, reopenCount: 0, hasNote: false });
  });

  it('events lists the latest first and honours limit', async () => {
    const id = await k.seed();
    await k.seedEvent(id, '2026-12-09T10:00:00Z', 'first', 'web');
    await k.seedEvent(id, '2026-12-09T11:00:00Z', 'second');
    const res = await k.send('GET', `/api/problems/${id}/events?limit=1`);
    expect(res.json()).toStrictEqual([{ at: '2026-12-09T11:00:00.000Z', message: 'second', app: null }]);
    expect((await k.send('GET', `/api/problems/${id}/events?limit=51`)).statusCode).toBe(400);
    expect((await k.send('GET', '/api/problems/nope/events')).statusCode).toBe(404);
  });

  it('patch requires csrf', async () => {
    const id = await k.seed();
    const res = await k.send('PATCH', `/api/problems/${id}`, { status: 'resolved' }, { cookie: k.cookie, origin: ORIGIN });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toStrictEqual({ error: 'csrf' });
  });

  it('resolve sets resolvedAt and open clears it', async () => {
    const id = await k.seed();
    const done = await k.send('PATCH', `/api/problems/${id}`, { status: 'resolved' });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toMatchObject({ status: 'resolved', resolvedAt: new Date(k.t.clock.now).toISOString() });
    const back = await k.send('PATCH', `/api/problems/${id}`, { status: 'open' });
    expect(back.json()).toMatchObject({ status: 'open', resolvedAt: null });
  });

  it('patch with a bad body is 400 and unknown id is 404', async () => {
    const id = await k.seed();
    const bad = await k.send('PATCH', `/api/problems/${id}`, { status: 'nope' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toStrictEqual({ error: 'PROBLEM_INVALID' });
    const missing = await k.send('PATCH', '/api/problems/00000000-0000-4000-8000-000000000000', { status: 'open' });
    expect(missing.statusCode).toBe(404);
  });

  it('problem resolved is audited', async () => {
    const id = await k.seed({ title: 'Disk full' });
    await k.send('PATCH', `/api/problems/${id}`, { status: 'resolved' });
    const [row] = await auditRows(k.t.db, 'problem.status');
    expect(row).toMatchObject({ actor: 'arin', detail: { title: 'Disk full', to: 'resolved' } });
  });
});
