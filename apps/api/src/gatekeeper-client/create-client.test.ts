import { expect, it } from 'vitest';
import { z } from 'zod';
import type { Config } from '../config.ts';
import { createGatekeeperClient } from './index.ts';

it('creates without url or secret and fails with GATEKEEPER_UNAVAILABLE when called', async () => {
  const client = createGatekeeperClient({} as Config);
  const err = await client.call('listApps', {}, z.unknown()).catch((e: unknown) => e);
  expect(err).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE' });
  const streamErr = await client.streamLogs('web', 10, new AbortController().signal)[Symbol.asyncIterator]().next().catch((e: unknown) => e);
  expect(streamErr).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE' });
});
