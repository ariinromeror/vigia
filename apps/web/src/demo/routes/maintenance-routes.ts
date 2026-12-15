import { MaintenanceInput, type MaintenanceWindow } from '@vigia/shared';
import { asRecord, badRequest, created, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const MIN_MS = 60_000;
const EXTEND_MIN = 30;
const iso = (ms: number) => new Date(ms).toISOString();

/** Quiet periods: start one, extend it by 30 minutes or end it. Only active windows are listed. */
export const MAINTENANCE_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/maintenance', handle: ({ state }) => ok(state.maintenance) },
  {
    method: 'POST',
    pattern: '/api/maintenance',
    handle: ({ state, body }) => {
      const input = MaintenanceInput.safeParse(body);
      if (!input.success || state.maintenance.some((window) => window.scope === input.data.scope))
        return badRequest('MAINTENANCE_INVALID');
      const now = state.now();
      const window: MaintenanceWindow = {
        id: crypto.randomUUID(),
        scope: input.data.scope,
        startsAt: iso(now),
        endsAt: iso(now + input.data.minutes * MIN_MS),
        endedAt: null,
      };
      state.maintenance = [...state.maintenance, window];
      return created(window);
    },
  },
  {
    method: 'PATCH',
    pattern: '/api/maintenance/:id',
    handle: ({ state, params, body }) => {
      const window = state.maintenance.find((item) => item.id === params.id);
      if (!window) return notFound('MAINTENANCE_NOT_FOUND');
      const { action } = asRecord(body);
      if (action === 'end') {
        state.maintenance = state.maintenance.filter((item) => item.id !== window.id);
        return ok({ ...window, endedAt: iso(state.now()) });
      }
      if (action !== 'extend') return badRequest('MAINTENANCE_INVALID');
      const extended = { ...window, endsAt: iso(Date.parse(window.endsAt) + EXTEND_MIN * MIN_MS) };
      state.maintenance = state.maintenance.map((item) => (item.id === window.id ? extended : item));
      return ok(extended);
    },
  },
];
