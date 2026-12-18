import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { loadConfig } from '../src/config.ts';
import type { Config } from '../src/config.ts';
import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { NO_STARTUP } from '../src/problems/grouping/startup-windows.ts';
import { buildServer } from '../src/server.ts';
import type { ServerOptions } from '../src/server.ts';
import { createTestDb } from './db.ts';
import { testEnv } from './env.ts';
import { TEST_PASSWORD, codeAt, createTestUser } from './user.ts';

export const ORIGIN = 'https://panel.example.test';
const START_MS = 1_700_000_000_000;

export interface TestApp {
  app: FastifyInstance;
  db: Db;
  config: Config;
  secret: string;
  clock: { now: number };
  close: () => Promise<void>;
}

export async function buildTestApp(
  envOverrides: NodeJS.ProcessEnv = {},
  options: ServerOptions = {},
): Promise<TestApp> {
  const config = loadConfig(testEnv(envOverrides));
  const db = await createTestDb();
  const { secret } = await createTestUser(db, config.masterKey);
  const clock = { now: START_MS };
  const app = await buildServer(config, db, () => clock.now, { startupAnchors: NO_STARTUP, ...options });
  return {
    app,
    db,
    config,
    secret,
    clock,
    close: async () => {
      await app.close();
      await closeDb(db).catch(() => undefined);
    },
  };
}

export function login(
  t: TestApp,
  overrides: Record<string, unknown> = {},
  headers: Record<string, string> = { origin: ORIGIN },
): Promise<LightMyRequestResponse> {
  return t.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers,
    payload: {
      username: 'arin',
      password: TEST_PASSWORD,
      totp: codeAt(t.secret, t.clock.now),
      ...overrides,
    },
  });
}

export function sessionCookie(res: LightMyRequestResponse): string {
  const raw = res.headers['set-cookie'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  const pair = first?.split(';')[0];
  if (!pair) throw new Error('test: response has no set-cookie');
  return pair;
}
