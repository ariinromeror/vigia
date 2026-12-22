import { AuditQuerySchema } from '@vigia/shared';
import { DEMO_AUDIT_TOTAL, demoAudit } from '../data/audit.ts';
import { badRequest, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** The audit log: the demo has one page of lines; the total says there are more, like the real screen. */
export const AUDIT_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/audit',
    handle: ({ state, query }) => {
      const parsed = AuditQuerySchema.safeParse(Object.fromEntries(query));
      if (!parsed.success) return badRequest('AUDIT_QUERY_INVALID');
      const { kind, page } = parsed.data;
      const all = demoAudit(state.now(), state.lang());
      const entries = kind ? all.filter((entry) => entry.kind === kind) : all;
      if (page > 1) return ok({ entries: [], total: kind ? entries.length : DEMO_AUDIT_TOTAL, page });
      return ok({ entries, total: kind ? entries.length : DEMO_AUDIT_TOTAL, page });
    },
  },
];
