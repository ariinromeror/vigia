import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost } from '../../test/ingest.ts';
import { connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

it('problems-changed is sent after ingest', async () => {
  const client = await connectReady(await listenOnFreePort(t), await loginCookie(t));
  client.send({ type: 'subscribe', topic: 'problems' });
  await client.sync();
  const event = {
    key: createHash('sha256').update('e1').digest('hex'),
    at: new Date(t.clock.now - 1000).toISOString(),
    source: 'container',
    kind: 'app-error',
    app: 'web',
    unit: null,
    message: 'ERROR boom',
    fields: {},
  };
  const res = await signedPost(t, '/api/internal/ingest/events', { events: [event] });
  expect(res.statusCode).toBe(204);
  expect(await client.next()).toEqual({ type: 'problems-changed' });
});
