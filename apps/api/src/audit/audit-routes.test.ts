import type { AuditEntry } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';

interface Page {
  entries: AuditEntry[];
  total: number;
  page: number;
}

describe('GET /api/audit', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const get = async (qs = ''): Promise<Page> => (await k.send('GET', `/api/audit${qs}`)).json<Page>();

  it('no session is 401', async () => {
    expect((await k.send('GET', '/api/audit', undefined, {})).statusCode).toBe(401);
  });

  it('bad range is 400', async () => {
    const res = await k.send('GET', '/api/audit?range=forever');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'AUDIT_QUERY_INVALID' });
  });

  it('filters by kind', async () => {
    await k.send('PUT', '/api/settings/notify', { enabled: false });
    const access = await get('?kind=access');
    expect(access.total).toBeGreaterThan(0);
    expect(access.entries.every((e) => e.kind === 'access')).toBe(true);
    const settings = await get('?kind=settings');
    expect(settings.entries.map((e) => e.event)).toStrictEqual(['notify.changed']);
  });

  it('second page', async () => {
    for (let i = 0; i < 11; i += 1) await k.send('PUT', '/api/settings/notify', { enabled: i % 2 === 0 });
    const first = await get('?kind=settings');
    const second = await get('?kind=settings&page=2');
    expect(first).toMatchObject({ total: 11, page: 1 });
    expect(first.entries).toHaveLength(10);
    expect(second).toMatchObject({ total: 11, page: 2 });
    expect(second.entries).toHaveLength(1);
  });
});
