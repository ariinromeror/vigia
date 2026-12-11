import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { connectLive, connectReady, listenOnFreePort, loginCookie } from '../../test/live-client.ts';

describe('GET /api/live handshake', () => {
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

  it('rejects foreign origin with 4403', async () => {
    const client = connectLive(url, { cookie, origin: 'https://evil.example.test' });
    expect(await client.closed).toBe(4403);
  });

  it('rejects a missing origin with 4403', async () => {
    const client = connectLive(url, { cookie });
    expect(await client.closed).toBe(4403);
  });

  it('rejects without session with 4401', async () => {
    const client = connectLive(url, { origin: ORIGIN });
    expect(await client.closed).toBe(4401);
  });

  it('rejects an unknown session cookie with 4401', async () => {
    const name = t.config.sessionCookieName;
    const client = connectLive(url, { origin: ORIGIN, cookie: `${name}=nope` });
    expect(await client.closed).toBe(4401);
  });

  it('bad message returns LIVE_BAD_MESSAGE and keeps the socket open', async () => {
    const client = await connectReady(url, cookie);
    client.send({ type: 'subscribe', topic: 'nope' });
    expect(await client.next()).toEqual({ type: 'error', code: 'LIVE_BAD_MESSAGE' });
    client.send({ type: 'subscribe', topic: 'host', extra: 1 });
    expect(await client.next()).toEqual({ type: 'error', code: 'LIVE_BAD_MESSAGE' });
    expect(client.ws.readyState).toBe(client.ws.OPEN);
  });

  it('closes the 6th socket of the same session with 4429', async () => {
    const open = [];
    for (let i = 0; i < 5; i++) open.push(await connectReady(url, cookie));
    const sixth = connectLive(url, { cookie, origin: ORIGIN });
    expect(await sixth.closed).toBe(4429);
    expect(open.every((client) => client.ws.readyState === client.ws.OPEN)).toBe(true);
  });

  it('frees a slot when a socket closes', async () => {
    const open = [];
    for (let i = 0; i < 5; i++) open.push(await connectReady(url, cookie));
    const first = open[0];
    if (!first) throw new Error('test: no client');
    first.ws.close();
    await first.closed;
    const replacement = await connectReady(url, cookie);
    expect(replacement.ws.readyState).toBe(replacement.ws.OPEN);
  });
});
