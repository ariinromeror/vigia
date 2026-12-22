import { WebCheckInput } from '@vigia/shared';
import { demoApps, demoUptime } from '../data/apps.ts';
import { badRequest, created, noContent, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const NO_UPTIME = {
  pct24h: null,
  pct7d: null,
  pct30d: null,
  days: [] as unknown[],
  last: null,
};

/** Containers, the watched webs (add and delete) and their uptime. */
export const APPS_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/apps',
    handle: ({ state }) => {
      const now = state.now();
      return ok({ snapshot: demoApps(now, state.lang()), receivedAt: new Date(now).toISOString() });
    },
  },
  { method: 'GET', pattern: '/api/checks', handle: ({ state }) => ok(state.checks) },
  {
    method: 'POST',
    pattern: '/api/checks',
    handle: ({ state, body }) => {
      const input = WebCheckInput.safeParse(body);
      if (!input.success) return badRequest('CHECK_INVALID');
      const check = { ...input.data, id: crypto.randomUUID(), appName: input.data.appName ?? null, enabled: true };
      state.checks = [...state.checks, check];
      return created(check);
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/checks/:id',
    handle: ({ state, params }) => {
      if (!state.checks.some((check) => check.id === params.id)) return notFound('CHECK_NOT_FOUND');
      state.checks = state.checks.filter((check) => check.id !== params.id);
      return noContent();
    },
  },
  {
    method: 'GET',
    pattern: '/api/apps/:name/uptime',
    handle: ({ state, params }) => {
      const name = params.name ?? '';
      const watched = state.checks.some((check) => check.appName === name);
      return ok(watched ? demoUptime(name, state.now()) : NO_UPTIME);
    },
  },
];
