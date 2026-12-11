import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validHost } from '../../test/ingest.ts';
import { connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

const HOST_PATH = '/api/internal/ingest/host';
const GREEN = { type: 'traffic-light', data: { level: 'green', reasons: [] } };

describe('live traffic-light topic', () => {
  let t: TestApp;
  let url: string;
  let cookie: string;

  beforeEach(async () => {
    t = await buildTestApp();
    cookie = await loginCookie(t);
    url = await listenOnFreePort(t);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await t.close();
  });

  it('live traffic-light topic sends current value on subscribe', async () => {
    await signedPost(t, HOST_PATH, validHost);
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'traffic-light' });
    expect(await client.next()).toEqual(GREEN);
  });

  it('live traffic-light topic resends only when it changes', async () => {
    await signedPost(t, HOST_PATH, validHost);
    const client = await connectReady(url, cookie);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    client.send({ type: 'subscribe', topic: 'traffic-light' });
    expect(await client.next()).toEqual(GREEN);

    // Same state: a timer tick and a new host report send nothing.
    await vi.advanceTimersByTimeAsync(5000);
    await signedPost(t, HOST_PATH, validHost);

    // The gatekeeper goes silent: no report arrives, the tick turns it red.
    t.clock.now += 31_000;
    await vi.advanceTimersByTimeAsync(5000);
    expect(await client.next()).toEqual({
      type: 'traffic-light',
      data: { level: 'red', reasons: [{ code: 'gatekeeper-silent' }] },
    });
  });
});
