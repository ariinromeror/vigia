import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessions } from '@vigia/db';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validHost } from '../../test/ingest.ts';
import { connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

const MIN = 60_000;
const HOST_PATH = '/api/internal/ingest/host';

describe('live connections and the session', () => {
  let t: TestApp;
  let url: string;
  let cookie: string;
  let loginMs: number;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    t = await buildTestApp();
    loginMs = t.clock.now;
    cookie = await loginCookie(t);
    url = await listenOnFreePort(t);
  });
  afterEach(async () => {
    await t.close();
    vi.useRealTimers();
  });

  it('live traffic does not refresh session', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'host' });
    await client.sync();
    t.clock.now += 10 * MIN;
    for (let i = 0; i < 3; i++) {
      await signedPost(t, HOST_PATH, validHost);
      await client.next();
    }
    const rows = await t.db.select().from(sessions);
    expect(rows[0]?.lastSeenAt.getTime()).toBe(loginMs);
  });

  it('live closes with 4401 after idle expiry', async () => {
    const client = await connectReady(url, cookie);
    t.clock.now += 31 * MIN;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await client.closed).toBe(4401);
  });

  it('keeps the socket while the session is alive at the check', async () => {
    const client = await connectReady(url, cookie);
    t.clock.now += 20 * MIN;
    await vi.advanceTimersByTimeAsync(60_000);
    client.send({ type: 'subscribe', topic: 'host' });
    await client.sync();
    await signedPost(t, HOST_PATH, validHost);
    expect(await client.next()).toEqual({ type: 'host', data: validHost });
  });

  it('leaves no latest listeners or timers behind after closing', async () => {
    let active = 0;
    // The API's own self-monitoring timer is always there; only the live ones are counted.
    const baseline = vi.getTimerCount();
    const original = t.app.latest.onUpdate.bind(t.app.latest);
    vi.spyOn(t.app.latest, 'onUpdate').mockImplementation((listener) => {
      active += 1;
      const remove = original(listener);
      return () => {
        active -= 1;
        remove();
      };
    });
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'host' });
    expect(active).toBe(1);
    expect(vi.getTimerCount() - baseline).toBe(1);
    client.ws.close();
    await client.closed;
    await vi.waitFor(() => {
      expect(active).toBe(0);
      expect(vi.getTimerCount() - baseline).toBe(0);
    });
  });
});
