import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps, validHost } from '../../test/ingest.ts';
import { connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

const HOST_PATH = '/api/internal/ingest/host';
const APPS_PATH = '/api/internal/ingest/apps';

describe('live host and apps topics', () => {
  let t: TestApp;
  let url: string;
  let cookie: string;

  beforeEach(async () => {
    t = await buildTestApp();
    cookie = await loginCookie(t);
    url = await listenOnFreePort(t);
  });
  afterEach(async () => {
    await t.close();
  });

  it('sends host sample after ingest', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'host' });
    await client.sync();
    await signedPost(t, HOST_PATH, validHost);
    expect(await client.next()).toEqual({ type: 'host', data: validHost });
  });

  it('sends the latest value right after subscribing', async () => {
    await signedPost(t, HOST_PATH, validHost);
    await signedPost(t, APPS_PATH, validApps);
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'host' });
    client.send({ type: 'subscribe', topic: 'apps' });
    expect(await client.next()).toEqual({ type: 'host', data: validHost });
    expect(await client.next()).toEqual({ type: 'apps', data: validApps });
  });

  it('only sends topics the client subscribed to', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'apps' });
    await client.sync();
    await signedPost(t, HOST_PATH, validHost);
    await signedPost(t, APPS_PATH, validApps);
    expect(await client.next()).toEqual({ type: 'apps', data: validApps });
  });

  it('stops sending after unsubscribe', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'host' });
    client.send({ type: 'unsubscribe', topic: 'host' });
    client.send({ type: 'subscribe', topic: 'apps' });
    await client.sync();
    await signedPost(t, HOST_PATH, validHost);
    await signedPost(t, APPS_PATH, validApps);
    expect(await client.next()).toEqual({ type: 'apps', data: validApps });
  });

  it('accepts traffic-light as a topic without sending anything yet', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'traffic-light' });
    client.send({ type: 'subscribe', topic: 'apps' });
    await client.sync();
    await signedPost(t, APPS_PATH, validApps);
    expect(await client.next()).toEqual({ type: 'apps', data: validApps });
  });
});
