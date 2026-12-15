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
    expect(body.total).toBe(3);
    expect(body.items.map((item) => ProblemSummary.safeParse(item).success)).toEqual([true, true, true]);
  });

  it('the list filters by status, app and text', async () => {
    const { call } = demoWorld();
    const status = (await call('GET', '/api/problems?status=resolved')).body as List;
    expect(status.items).toHaveLength(1);
    const app = (await call('GET', '/api/problems?app=nube')).body as List;
    expect(app.total).toBe(1);
    const text = (await call('GET', '/api/problems?q=SSH')).body as List;
    expect(text.total).toBe(1);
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
    expect(list.total).toBe(2);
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
