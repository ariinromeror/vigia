import type { Db } from '@vigia/db';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../config.ts';
import type { GatekeeperClient } from '../../gatekeeper-client/index.ts';
import { testEnv } from '../../../test/env.ts';
import { appInfo } from './proposal-fixtures.ts';
import { createProposalDeps } from './proposal-wiring.ts';

/** The gatekeeper answers `listApps` with a plain list of apps, as `apps/gatekeeper/src/handlers.ts` does. */
const gatekeeperSaying = (data: unknown): GatekeeperClient => ({
  call: (_op, _body, schema) => Promise.resolve(schema.parse(data)),
  streamLogs: () => (async function* () { /* none */ })(),
  readLogs: () => Promise.resolve([]),
});

const depsWith = (gatekeeper: GatekeeperClient) =>
  createProposalDeps({
    db: {} as Db,
    serverId: 's',
    config: loadConfig(testEnv()),
    clock: () => 0,
    lock: {} as never,
    gatekeeper,
    log: { error: () => undefined },
  });

describe('createProposalDeps', () => {
  it('listApps reads the plain list the real gatekeeper sends', async () => {
    const shop = appInfo('shop');
    const deps = depsWith(gatekeeperSaying([shop]));
    expect(await deps.pieces.listApps()).toEqual([shop]);
  });
});
