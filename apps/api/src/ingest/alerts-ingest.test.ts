import { afterEach, beforeEach, expect, it } from 'vitest';
import { alertOutbox } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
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

const unplugged = { ...validHost, battery: { levelPct: 80, pluggedIn: false, healthPct: 90 } };

it('ingest of an unplugged host queues one outbox row', async () => {
  expect((await signedPost(t, HOST, unplugged)).statusCode).toBe(204);
  t.clock.now += 5000;
  expect((await signedPost(t, HOST, unplugged)).statusCode).toBe(204);
  const rows = await t.db.select().from(alertOutbox);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'power-loss', urgency: 'high' });
});

it('ingest of a host on mains queues nothing', async () => {
  await signedPost(t, HOST, { ...validHost, battery: { levelPct: 80, pluggedIn: true, healthPct: 90 } });
  expect(await t.db.select().from(alertOutbox)).toEqual([]);
});

it('an app that stops queues an app-down row', async () => {
  const app = { name: 'web', image: 'i', state: 'running', health: 'none', manageable: true, restartCount: 0, startedAt: null, cpuPct: null, memBytes: null, card: DEFAULT_APP_CARD };
  const at = new Date(t.clock.now).toISOString();
  await signedPost(t, '/api/internal/ingest/apps', { at, apps: [app] });
  await signedPost(t, '/api/internal/ingest/apps', { at, apps: [{ ...app, state: 'exited' }] });
  const rows = await t.db.select().from(alertOutbox);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'app-down', url: '/apps/web' });
});

it('a batch with a new problem queues a problem-new row without the error text', async () => {
  const event = {
    key: 'a'.repeat(64),
    at: new Date(t.clock.now - 1000).toISOString(),
    source: 'container',
    kind: 'app-error',
    app: 'web',
    unit: null,
    message: 'ERROR secret-token-123 leaked in stack',
    fields: {},
  };
  expect((await signedPost(t, '/api/internal/ingest/events', { events: [event] })).statusCode).toBe(204);
  const rows = await t.db.select().from(alertOutbox);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'problem-new' });
  expect(rows[0]?.url).toMatch(/^\/problems\/.+/);
  expect(rows[0]?.body).toContain('web');
  expect(`${rows[0]?.title ?? ''}${rows[0]?.body ?? ''}`).not.toContain('secret-token');
});
