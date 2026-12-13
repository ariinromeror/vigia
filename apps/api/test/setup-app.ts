import type { LightMyRequestResponse } from 'fastify';
import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { loadConfig } from '../src/config.ts';
import type { Config } from '../src/config.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../src/metrics/ensure-server.ts';
import { buildServer } from '../src/server.ts';
import { issueSetupCode } from '../src/setup/issue-code.ts';
import { ORIGIN } from './app.ts';
import { createSession } from '../src/auth/sessions.ts';
import { createTestDb } from './db.ts';
import { testEnv } from './env.ts';
import { createTestUser } from './user.ts';

export const TAILNET_IP = '100.64.0.5';
const START_MS = 1_700_000_000_000;

export interface SetupApp {
  app: Awaited<ReturnType<typeof buildServer>>;
  db: Db;
  config: Config;
  serverId: string;
  clock: { now: number };
  /** Makes a setup code, like the setup-code command does. */
  issueCode: () => Promise<string>;
  call: (method: 'GET' | 'POST', url: string, opts?: CallOptions) => Promise<LightMyRequestResponse>;
  close: () => Promise<void>;
}

export interface CallOptions {
  payload?: object;
  cookies?: string[];
  ip?: string;
  headers?: Record<string, string>;
}

/** A server with no user yet, as right after an install. */
export async function buildSetupApp(env: NodeJS.ProcessEnv = {}): Promise<SetupApp> {
  const config = loadConfig(testEnv(env));
  const db = await createTestDb();
  const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  const clock = { now: START_MS };
  const app = await buildServer(config, db, () => clock.now);
  return {
    app,
    db,
    config,
    serverId,
    clock,
    issueCode: async () => (await issueSetupCode(db, serverId, clock.now)).code,
    call: (method, url, opts = {}) =>
      app.inject({
        method,
        url,
        remoteAddress: opts.ip ?? TAILNET_IP,
        headers: {
          origin: ORIGIN,
          ...(opts.cookies ? { cookie: opts.cookies.join('; ') } : {}),
          ...opts.headers,
        },
        ...(opts.payload ? { payload: opts.payload } : {}),
      }),
    close: async () => {
      await app.close();
      await closeDb(db).catch(() => undefined);
    },
  };
}

/** "name=value" of one cookie set by a response. */
export function cookieNamed(res: LightMyRequestResponse, name: string): string {
  const raw = res.headers['set-cookie'];
  const all = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const found = all.map((c) => c.split(';')[0] ?? '').find((pair) => pair.startsWith(`${name}=`));
  if (!found) throw new Error(`test: no ${name} cookie in the response`);
  return found;
}

/** Adds a user outside the wizard and logs it in; returns what a browser would send. */
export async function addUserSession(t: SetupApp): Promise<{ cookie: string; csrf: string }> {
  const { id } = await createTestUser(t.db, t.config.masterKey);
  const s = await createSession(t.db, id, t.clock.now, { ip: TAILNET_IP, userAgent: null });
  return { cookie: `${t.config.sessionCookieName}=${s.token}`, csrf: s.csrfToken };
}
