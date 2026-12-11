import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { probeInternet, tcpConnect } from './probe.ts';

describe('probeInternet', () => {
  it('succeeds when any target connects', async () => {
    const connect = (host: string) => Promise.resolve(host === '9.9.9.9');
    expect(await probeInternet(connect)).toBe(true);
  });

  it('fails when no target connects', async () => {
    expect(await probeInternet(() => Promise.resolve(false))).toBe(false);
  });
});

describe('tcpConnect', () => {
  it('is true for an open port and false for a closed one', async () => {
    const server = createServer().listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const port = (server.address() as AddressInfo).port;
    expect(await tcpConnect('127.0.0.1', port, 500)).toBe(true);
    server.close();
    expect(await tcpConnect('127.0.0.1', port, 500)).toBe(false);
  });
});
