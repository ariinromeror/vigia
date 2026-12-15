import type { Network } from '../api/network.ts';
import type { DemoState } from './demo-state-types.ts';
import { DEMO_ROUTES } from './routes/index.ts';
import type { DemoReply, DemoRoute } from './routes/types.ts';

const BASE = 'http://demo.invalid';

interface Match {
  route: DemoRoute;
  params: Record<string, string>;
}

function matchPattern(pattern: string, pathname: string): Record<string, string> | null {
  const wanted = pattern.split('/');
  const actual = pathname.split('/');
  if (wanted.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of wanted.entries()) {
    const value = actual[index] ?? '';
    if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(value);
    else if (part !== value) return null;
  }
  return params;
}

function findRoute(routes: DemoRoute[], method: string, pathname: string): Match | null {
  for (const route of routes) {
    if (route.method !== method) continue;
    const params = matchPattern(route.pattern, pathname);
    if (params) return { route, params };
  }
  return null;
}

function toResponse(reply: DemoReply): Response {
  if (reply.status === 204 || reply.body === undefined) return new Response(null, { status: reply.status });
  return new Response(JSON.stringify(reply.body), {
    status: reply.status,
    headers: { 'content-type': 'application/json' },
  });
}

const jsonReply = (status: number, error: string) => toResponse({ status, body: { error } });

/** The demo's replacement for `fetch`: answers from memory and never touches the network. */
export function createDemoFetch(state: DemoState, routes: DemoRoute[] = DEMO_ROUTES): Network['fetch'] {
  return (path, init) => {
    const method = (init.method ?? 'GET').toUpperCase();
    const url = new URL(path, BASE);
    const match = findRoute(routes, method, url.pathname);
    if (!match) {
      console.warn('DEMO_ROUTE_UNKNOWN', method, url.pathname);
      return Promise.resolve(jsonReply(404, 'DEMO_ROUTE_UNKNOWN'));
    }
    let body: unknown;
    try {
      body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    } catch {
      return Promise.resolve(jsonReply(400, 'DEMO_BODY_INVALID'));
    }
    const { params } = match;
    return Promise.resolve(toResponse(match.route.handle({ state, params, query: url.searchParams, body })));
  };
}
