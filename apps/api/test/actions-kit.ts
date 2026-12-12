import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createCodeLock } from '../src/actions/code-lock.ts';
import type { RunActionDeps } from '../src/actions/run-action.ts';
import { loadConfig } from '../src/config.ts';
import { startFakeGatekeeper } from '../src/gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper, FakeHandler } from '../src/gatekeeper-client/fake-gatekeeper.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../src/metrics/ensure-server.ts';
import { createTestDb } from './db.ts';
import { testEnv } from './env.ts';
import { createTestUser } from './user.ts';

export const NOW = 1_700_000_000_000;

export interface ActionKit {
  db: Db;
  userId: string;
  secret: string;
  serverId: string;
  gk: FakeGatekeeper;
  /** Ops the fake gatekeeper received, as "op:body". */
  calls: string[];
  clock: { now: number };
  deps: RunActionDeps;
  close: () => Promise<void>;
}

/** Answers every op with ok, unless `handler` says otherwise. */
export async function buildActionKit(handler?: FakeHandler): Promise<ActionKit> {
  const masterKey = loadConfig(testEnv()).masterKey;
  const db = await createTestDb();
  const { id: userId, secret } = await createTestUser(db, masterKey);
  const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  const calls: string[] = [];
  const gk = await startFakeGatekeeper((req, res, body) => {
    calls.push(`${req.url ?? ''}:${body}`);
    if (handler) {
      handler(req, res, body);
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, data: { ok: true } }));
  });
  const clock = { now: NOW };
  const deps: RunActionDeps = {
    db,
    serverId,
    masterKey,
    gatekeeper: () => ({ url: gk.url, secret: gk.secret }),
    lock: createCodeLock(),
    now: () => clock.now,
    log: { error: () => undefined },
  };
  return {
    db, userId, secret, serverId, gk, calls, clock, deps,
    close: async () => {
      await gk.close();
      await closeDb(db).catch(() => undefined);
    },
  };
}
