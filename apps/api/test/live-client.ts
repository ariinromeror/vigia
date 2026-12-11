import WebSocket from 'ws';
import type { TestApp } from './app.ts';
import { ORIGIN, login, sessionCookie } from './app.ts';

export interface LiveClient {
  ws: WebSocket;
  /** Resolves with the next JSON message received (queued if it came earlier). */
  next: () => Promise<Record<string, unknown>>;
  /** Resolves with the close code. */
  closed: Promise<number>;
  send: (message: unknown) => void;
  /** Resolves once the server has processed every message sent so far. */
  sync: () => Promise<void>;
}

export async function listenOnFreePort(t: TestApp): Promise<string> {
  await t.app.listen({ port: 0, host: '127.0.0.1' });
  const address = t.app.server.address();
  if (address === null || typeof address === 'string') throw new Error('test: no tcp address');
  return `ws://127.0.0.1:${String(address.port)}/api/live`;
}

export async function loginCookie(t: TestApp): Promise<string> {
  return sessionCookie(await login(t));
}

export function connectLive(
  url: string,
  headers: Record<string, string> = {},
): LiveClient {
  const ws = new WebSocket(url, { headers });
  const queue: Record<string, unknown>[] = [];
  const waiting: ((message: Record<string, unknown>) => void)[] = [];
  ws.on('message', (raw) => {
    const message = JSON.parse((raw as Buffer).toString('utf8')) as Record<string, unknown>;
    const waiter = waiting.shift();
    if (waiter) waiter(message);
    else queue.push(message);
  });
  const closed = new Promise<number>((resolve) => {
    ws.on('close', (code) => {
      resolve(code);
    });
    ws.on('error', () => undefined);
  });
  const client: LiveClient = {
    ws,
    closed,
    sync: async () => {
      client.send('sync');
      const reply = await client.next();
      if (reply.code !== 'LIVE_BAD_MESSAGE') throw new Error('test: sync got an unexpected message');
    },
    next: () => {
      const queued = queue.shift();
      if (queued) return Promise.resolve(queued);
      return new Promise((resolve) => waiting.push(resolve));
    },
    send: (message) => {
      const data = typeof message === 'string' ? message : JSON.stringify(message);
      if (ws.readyState === WebSocket.OPEN) ws.send(data);
      else ws.once('open', () => { ws.send(data); });
    },
  };
  return client;
}

/** Connects with a valid cookie and origin, and waits until the server finished authenticating. */
export async function connectReady(url: string, cookie: string): Promise<LiveClient> {
  const client = connectLive(url, { cookie, origin: ORIGIN });
  await client.sync();
  return client;
}
