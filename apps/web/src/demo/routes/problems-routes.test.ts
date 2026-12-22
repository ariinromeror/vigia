import { ProblemDetail, ProblemOccurrence, ProblemSummary } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from '../data/problems.ts';
import { demoWorld } from './test-support.ts';

const [MEMORY_ID, OOM_ID] = DEMO_PROBLEM_IDS;
type List = { items: unknown[]; total: number; page: number; pageSize: number };

describe('problems routes', () => {
  it('the list passes the shared schema and counts the problems', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/problems')).body as List;
    expect(body.total).toBe(6);
    expect(body.items.every((item) => ProblemSummary.safeParse(item).success)).toBe(true);
  });

  it('the list shows one group at a time and real is the default', async () => {
    const { call } = demoWorld();
    for (const [scope, total] of [['real', 6], ['test', 1], ['startup', 1], ['muted', 1]] as const) {
      const body = (await call('GET', `/api/problems?scope=${scope}`)).body as List;
      expect(body.total, scope).toBe(total);
      expect(body.items.every((item) => (item as { scope: string }).scope === scope), scope).toBe(true);
    }
    expect(((await call('GET', '/api/problems?scope=nope')).body as List).total).toBe(6);
  });

  it('real and open is the list the light counts', async () => {
    const { call } = demoWorld();
    expect(((await call('GET', '/api/problems?status=open')).body as List).total).toBe(3);
  });

  it('the muted problem gives its reason and goes back to real when its rule is removed', async () => {
    const { call } = demoWorld();
    const muted = ((await call('GET', '/api/problems?scope=muted')).body as { items: { id: string }[] }).items[0];
    const detail = (await call('GET', `/api/problems/${muted?.id ?? ''}`)).body as { mutedReason: string | null };
    expect(detail.mutedReason).toContain('miniaturas');
    const rules = ((await call('GET', '/api/noise-rules')).body as { items: { id: string; status: string }[] }).items;
    await call('DELETE', `/api/noise-rules/${rules.find((rule) => rule.status === 'active')?.id ?? ''}`);
    expect(((await call('GET', '/api/problems?status=open')).body as List).total).toBe(4);
  });

  it('the list filters by status, app and text', async () => {
    const { call } = demoWorld();
    const status = (await call('GET', '/api/problems?status=resolved')).body as List;
    expect(status.items).toHaveLength(2);
    const app = (await call('GET', '/api/problems?app=nube')).body as List;
    expect(app.total).toBe(1);
    const text = (await call('GET', '/api/problems?q=SSH')).body as List;
    expect(text.total).toBe(1);
  });

  it('in English the titles are English and the text search looks in them', async () => {
    const { call } = demoWorld('en');
    expect(((await call('GET', '/api/problems?q=slow')).body as List).total).toBe(1);
    expect(((await call('GET', '/api/problems?q=lenta')).body as List).total).toBe(0);
    expect((await call('GET', `/api/problems/${MEMORY_ID}`)).body).toMatchObject({ title: 'High memory in nube' });
  });

  it('a problem passes its schema; an unknown id answers 404 PROBLEM_NOT_FOUND', async () => {
    const { call } = demoWorld();
    expect(ProblemDetail.safeParse((await call('GET', `/api/problems/${OOM_ID}`)).body).success).toBe(true);
    expect(await call('GET', '/api/problems/nope')).toEqual({ status: 404, body: { error: 'PROBLEM_NOT_FOUND' } });
  });

  it('its events pass the shared schema', async () => {
    const { call } = demoWorld();
    const events = (await call('GET', `/api/problems/${MEMORY_ID}/events`)).body as unknown[];
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => ProblemOccurrence.safeParse(event).success)).toBe(true);
  });

  it('resolving a problem is kept and comes back on the list', async () => {
    const { call } = demoWorld();
    const reply = await call('PATCH', `/api/problems/${MEMORY_ID}`, { status: 'resolved' });
    expect((reply.body as { status: string; resolvedAt: string | null }).resolvedAt).not.toBeNull();
    const list = (await call('GET', '/api/problems?status=resolved')).body as List;
    expect(list.total).toBe(3);
  });

  it('reopening a resolved problem counts one more reopening', async () => {
    const { call } = demoWorld();
    const reply = await call('PATCH', `/api/problems/${OOM_ID}`, { status: 'open' });
    expect(reply.body).toMatchObject({ status: 'open', resolvedAt: null, reopenCount: 1 });
  });

  it('a bad status answers 400 and an unknown problem 404', async () => {
    const { call } = demoWorld();
    expect((await call('PATCH', `/api/problems/${MEMORY_ID}`, { status: 'sleeping' })).status).toBe(400);
    expect((await call('PATCH', '/api/problems/nope', { status: 'open' })).status).toBe(404);
  });
});
