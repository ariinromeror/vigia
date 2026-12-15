import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDemoFetch } from './demo-fetch.ts';
import { createDemoState } from './demo-state.ts';
import type { DemoRoute } from './routes/types.ts';

const state = createDemoState(() => Date.UTC(2026, 11, 14, 10, 7, 13));

const ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/things/:id', handle: ({ params, query }) => ({ status: 200, body: { id: params.id, tag: query.get('tag') } }) },
  { method: 'DELETE', pattern: '/api/things/:id', handle: () => ({ status: 204 }) },
  { method: 'POST', pattern: '/api/things', handle: ({ body }) => ({ status: 201, body }) },
];
const run = createDemoFetch(state, ROUTES);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createDemoFetch', () => {
  it('unknown route answers 404 DEMO_ROUTE_UNKNOWN and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await run('/api/nothing?x=1', { method: 'GET' });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'DEMO_ROUTE_UNKNOWN' });
    expect(warn).toHaveBeenCalledWith('DEMO_ROUTE_UNKNOWN', 'GET', '/api/nothing');
  });

  it('a known path with another method is also unknown', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect((await run('/api/things/7', { method: 'PUT' })).status).toBe(404);
  });

  it('passes the decoded :id and the query to the route', async () => {
    const response = await run('/api/things/a%20b?tag=x', {});
    expect(await response.json()).toEqual({ id: 'a b', tag: 'x' });
  });

  it('answers JSON with the content-type header', async () => {
    const response = await run('/api/things/1', { method: 'GET' });
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('a 204 reply has no body', async () => {
    const response = await run('/api/things/1', { method: 'DELETE' });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
  });

  it('hands the parsed JSON body to the route', async () => {
    const response = await run('/api/things', { method: 'POST', body: JSON.stringify({ a: 1 }) });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ a: 1 });
  });

  it('a body that is not JSON answers 400 DEMO_BODY_INVALID', async () => {
    const response = await run('/api/things', { method: 'POST', body: '{nope' });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'DEMO_BODY_INVALID' });
  });
});
