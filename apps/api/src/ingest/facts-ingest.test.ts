import { afterEach, beforeEach, expect, it } from 'vitest';
import { alertOutbox, getSetting } from '@vigia/db';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validHost } from '../../test/ingest.ts';

const HOST = '/api/internal/ingest/host';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const withPeers = (ids: string[]) => ({
  ...validHost,
  facts: {
    at: '2026-12-12T10:00:00.000Z',
    rebootRequired: false,
    updates: 0,
    securityUpdates: 0,
    tailscalePeers: ids.map((id) => ({ id, name: `dev-${id}` })),
  },
});

it('the first peers list is saved without a notice', async () => {
  await signedPost(t, HOST, withPeers(['a']));
  expect(await t.db.select().from(alertOutbox)).toEqual([]);
  const server = await t.db.query.servers.findFirst();
  expect(await getSetting(t.db, server?.id ?? '', 'tailscale.knownPeers')).toEqual(['a']);
});

it('a new Tailscale device queues one notice and is remembered', async () => {
  await signedPost(t, HOST, withPeers(['a']));
  await signedPost(t, HOST, withPeers(['a', 'b']));
  await signedPost(t, HOST, withPeers(['a', 'b']));
  const rows = await t.db.select().from(alertOutbox);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'tailscale-device' });
});
