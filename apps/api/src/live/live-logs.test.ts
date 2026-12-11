import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { logLine, startFakeLogs } from '../../test/fake-logs.ts';
import type { FakeLogs } from '../../test/fake-logs.ts';
import { connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

describe('live logs topic', () => {
  let t: TestApp;
  let logs: FakeLogs;
  let url: string;
  let cookie: string;

  beforeEach(async () => {
    logs = await startFakeLogs();
    t = await buildTestApp(logs.env);
    cookie = await loginCookie(t);
    url = await listenOnFreePort(t);
  });
  afterEach(async () => {
    await t.close();
    await logs.gatekeeper.close();
  });

  it('sends log lines to a client that subscribed', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'logs:web' });
    expect(await client.next()).toEqual({ type: 'log', app: 'web', line: logLine('hello') });
  });

  it('two clients share one gatekeeper connection, closed when both leave', async () => {
    const first = await connectReady(url, cookie);
    const second = await connectReady(url, cookie);
    first.send({ type: 'subscribe', topic: 'logs:web' });
    second.send({ type: 'subscribe', topic: 'logs:web' });
    await first.next();
    await second.next();
    expect(logs.opened()).toBe(1);
    first.send({ type: 'unsubscribe', topic: 'logs:web' });
    await first.sync();
    second.ws.close();
    await logs.waitClosed(1);
  });

  it('closing the socket stops the stream', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'logs:web' });
    await client.next();
    client.ws.close();
    await logs.waitClosed(1);
  });

  it('answers GATEKEEPER_UNAVAILABLE and keeps the socket open when the gatekeeper is down', async () => {
    await logs.gatekeeper.close();
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'logs:web' });
    expect(await client.next()).toEqual({ type: 'error', code: 'GATEKEEPER_UNAVAILABLE' });
    expect(client.ws.readyState).toBe(client.ws.OPEN);
  });
});
