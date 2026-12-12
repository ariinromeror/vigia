import type { LightMyRequestResponse } from 'fastify';
import { errorEvents, problems, servers } from '@vigia/db';
import { buildTestApp, login, ORIGIN, sessionCookie } from './app.ts';
import type { TestApp } from './app.ts';

export interface ProblemsKit {
  t: TestApp;
  serverId: string;
  /** Request with session and CSRF; pass `headers` to override them (e.g. `{}` for none). */
  send: (
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    payload?: unknown,
    headers?: Record<string, string>,
  ) => Promise<LightMyRequestResponse>;
  /** Inserts a problem row; returns its id. */
  seed: (over?: Partial<typeof problems.$inferInsert>) => Promise<string>;
  seedEvent: (problemId: string, at: string, message: string, appName?: string) => Promise<void>;
  cookie: string;
}

let counter = 0;

/** Test app with a logged-in user plus helpers to seed problems. */
export async function buildProblemsKit(): Promise<ProblemsKit> {
  const t = await buildTestApp();
  const res = await login(t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  const [server] = await t.db.select().from(servers);
  if (!server) throw new Error('test: no server');
  const serverId = server.id;
  return {
    t,
    serverId,
    cookie,
    send: (method, url, payload, headers) =>
      t.app.inject({
        method,
        url,
        headers: headers ?? { cookie, origin: ORIGIN, 'x-csrf-token': csrf },
        ...(payload === undefined ? {} : { payload: payload as object }),
      }),
    seed: async (over = {}) => {
      counter += 1;
      const [row] = await t.db
        .insert(problems)
        .values({
          serverId,
          fingerprint: `fp-${String(counter)}`,
          source: 'container',
          kind: 'app-error',
          title: `Problem ${String(counter)}`,
          sample: 'sample text',
          count: 1,
          firstSeen: new Date('2026-12-01T00:00:00Z'),
          lastSeen: new Date('2026-12-10T00:00:00Z'),
          ...over,
        })
        .returning();
      if (!row) throw new Error('test: seed returned no row');
      return row.id;
    },
    seedEvent: async (problemId, at, message, appName) => {
      counter += 1;
      await t.db.insert(errorEvents).values({
        serverId,
        problemId,
        eventKey: `ek-${String(counter)}`,
        at: new Date(at),
        source: 'container',
        kind: 'app-error',
        appName: appName ?? null,
        message,
      });
    },
  };
}
