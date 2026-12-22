import { users } from '@vigia/db';
import type { LightMyRequestResponse } from 'fastify';
import { DEFAULT_SERVER_NAME, ensureServer } from '../src/metrics/ensure-server.ts';
import { createRepairerKey } from '../src/repairs/key/key-store.ts';
import { buildTestApp } from './app.ts';
import type { TestApp } from './app.ts';
import type { ServerOptions } from '../src/server.ts';

/** Inside the private network, so the repairer door lets the call reach the key check. */
export const PRIVATE_IP = '100.64.0.9';

export interface RepairerKit {
  t: TestApp;
  serverId: string;
  userId: string;
  key: string;
  prefix: string;
  /** A call with the key (or the given authorization header) from the private network. */
  call: (
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    opts?: { payload?: unknown; authorization?: string | null; ip?: string; headers?: Record<string, string> },
  ) => Promise<LightMyRequestResponse>;
}

export async function buildRepairerKit(
  env: NodeJS.ProcessEnv = {},
  options: ServerOptions = {},
): Promise<RepairerKit> {
  const t = await buildTestApp(env, options);
  const serverId = await ensureServer(t.db, DEFAULT_SERVER_NAME);
  const [user] = await t.db.select().from(users);
  if (!user) throw new Error('test: the test user is missing');
  const made = await createRepairerKey(t.db, serverId, user.id, new Date(t.clock.now));
  const call: RepairerKit['call'] = (method, url, opts = {}) => {
    const authorization = opts.authorization === undefined ? `Bearer ${made.key}` : opts.authorization;
    return t.app.inject({
      method,
      url,
      remoteAddress: opts.ip ?? PRIVATE_IP,
      headers: { ...(authorization === null ? {} : { authorization }), ...(opts.headers ?? {}) },
      ...(opts.payload === undefined ? {} : { payload: opts.payload as object }),
    });
  };
  return { t, serverId, userId: user.id, key: made.key, prefix: made.prefix, call };
}
