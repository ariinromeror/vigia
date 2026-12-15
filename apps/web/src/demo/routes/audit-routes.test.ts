import { describe, expect, it } from 'vitest';
import { DEMO_AUDIT_TOTAL } from '../data/audit.ts';
import { demoWorld } from './test-support.ts';

type Reply = { entries: { kind: string }[]; total: number; page: number };

describe('audit route', () => {
  it('the first page has the lines and the demo total', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/audit?range=7d')).body as Reply;
    expect(body.entries).toHaveLength(6);
    expect(body.total).toBe(DEMO_AUDIT_TOTAL);
    expect(body.page).toBe(1);
  });

  it('filters by kind and counts only what matches', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/audit?range=7d&kind=problem')).body as Reply;
    expect(body.entries.every((entry) => entry.kind === 'problem')).toBe(true);
    expect(body.total).toBe(body.entries.length);
  });

  it('a later page is empty and keeps its number', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/audit?range=7d&page=2')).body as Reply;
    expect(body).toMatchObject({ entries: [], page: 2 });
  });

  it('a bad range or kind answers 400 AUDIT_QUERY_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('GET', '/api/audit?range=1y')).toEqual({ status: 400, body: { error: 'AUDIT_QUERY_INVALID' } });
    expect((await call('GET', '/api/audit?kind=party')).status).toBe(400);
  });
});
