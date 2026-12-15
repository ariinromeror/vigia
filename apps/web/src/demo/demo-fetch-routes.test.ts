import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../api/api-fetch.ts';
import { getNetwork, setNetwork } from '../api/network.ts';
import { createDemoFetch } from './demo-fetch.ts';
import { createDemoState } from './demo-state.ts';
import { DEMO_ROUTES } from './routes/index.ts';
import { WEB_CALLS } from './web-calls.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const makeState = () => createDemoState(() => NOW);
const original = getNetwork();
const initOf = (method: string): RequestInit => (method === 'GET' ? { method } : { method, body: '{}' });

afterEach(() => {
  setNetwork(original);
  vi.restoreAllMocks();
});

describe('the demo fetch with the real route list', () => {
  it('every route the web calls is known', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const run = createDemoFetch(makeState());
    for (const [method, path] of WEB_CALLS) {
      const response = await run(path, initOf(method));
      const body = (await response.clone().text()).includes('DEMO_ROUTE_UNKNOWN');
      expect(body, `${method} ${path}`).toBe(false);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('no two routes share the same method and pattern', () => {
    const keys = DEMO_ROUTES.map((route) => `${route.method} ${route.pattern}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('never calls the real fetch', async () => {
    const real = vi.spyOn(globalThis, 'fetch');
    const run = createDemoFetch(makeState());
    for (const [method, path] of WEB_CALLS) await run(path, initOf(method));
    await run('/api/not-a-route', {});
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(real).not.toHaveBeenCalled();
  });

  it('apiFetch through the network door gets the demo session', async () => {
    const real = vi.spyOn(globalThis, 'fetch');
    setNetwork({ ...original, fetch: createDemoFetch(makeState()), serviceWorker: null });
    const session = await apiFetch('/api/session');
    expect(session).toMatchObject({ username: 'demo' });
    expect(real).not.toHaveBeenCalled();
  });

  it('apiFetch turns the demo refusal of a bad code into an ApiRequestError with its name', async () => {
    setNetwork({ ...original, fetch: createDemoFetch(makeState()), serviceWorker: null });
    const failure = apiFetch('/api/apps/blog/actions', { method: 'POST', body: JSON.stringify({ action: 'restart', code: 'x' }) });
    await expect(failure).rejects.toMatchObject({ status: 401, code: 'ACTION_CODE_INVALID' });
  });
});
