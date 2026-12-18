import { HOST_RANGES, demoHostHistory, demoHostStatus, demoTrafficLight } from '../data/host.ts';
import { countsForLight } from '../data/problems.ts';
import { ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const isoNow = (now: number) => new Date(now).toISOString();

/** Inicio and Servidor screens: the light, the last reading and the history charts. */
export const HOST_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/status/traffic-light',
    handle: ({ state }) => ok(demoTrafficLight(state.problems.filter(countsForLight).length)),
  },
  {
    method: 'GET',
    pattern: '/api/host/status',
    handle: ({ state }) => {
      const now = state.now();
      return ok({ status: demoHostStatus(now), receivedAt: isoNow(now) });
    },
  },
  {
    method: 'GET',
    pattern: '/api/metrics/host',
    handle: ({ state, query }) => {
      const asked = query.get('range');
      const range = HOST_RANGES.find((known) => known === asked) ?? '24h';
      return ok(demoHostHistory(range, state.now()));
    },
  },
];
