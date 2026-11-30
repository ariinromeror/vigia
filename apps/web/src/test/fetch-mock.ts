import { vi } from 'vitest';

export interface MockReply {
  status: number;
  body?: unknown;
}

export type MockRoutes = Record<string, (init?: RequestInit) => MockReply>;

/** Stubs global fetch. Route keys look like "POST /api/auth/login". Unknown routes throw. */
export function mockApi(routes: MockRoutes) {
  const fetchMock = vi.fn((input: unknown, init?: RequestInit) => {
    const path = String(input);
    const key = `${(init?.method ?? 'GET').toUpperCase()} ${path}`;
    const route = routes[key];
    if (!route) throw new Error(`mockApi: no route for "${key}"`);
    const reply = route(init);
    const noBody = reply.status === 204 || reply.body === undefined;
    const text = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body);
    return Promise.resolve(new Response(noBody ? null : text, { status: reply.status }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Calls made to fetch, as "METHOD path" strings. */
export function callsTo(fetchMock: ReturnType<typeof mockApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([path, init]) => `${(init?.method ?? 'GET').toUpperCase()} ${String(path)}` === key,
  );
}
