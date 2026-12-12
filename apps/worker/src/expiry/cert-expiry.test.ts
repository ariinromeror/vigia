import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:tls';
import type { Server } from 'node:tls';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { certDaysLeft } from './cert-expiry.ts';

let server: Server | undefined;
let dir: string | undefined;
afterEach(async () => {
  await new Promise<void>((resolve) => {
    if (server) server.close(() => { resolve(); });
    else resolve();
  });
  server = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

async function startServer(): Promise<number> {
  dir = mkdtempSync(join(tmpdir(), 'vigia-cert-'));
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '10', '-subj', '/CN=localhost',
      '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem')],
    { stdio: 'ignore' },
  );
  server = createServer({ key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) });
  await new Promise<void>((resolve) => {
    server?.listen(0, '127.0.0.1', resolve);
  });
  return (server.address() as { port: number }).port;
}

describe('certDaysLeft', () => {
  it('reads days left', async () => {
    const port = await startServer();
    const days = await certDaysLeft({ host: '127.0.0.1', port, servername: 'localhost' });
    expect(days).toBeGreaterThanOrEqual(9);
    expect(days).toBeLessThanOrEqual(10);
  });

  it('unreachable is null and logged once', async () => {
    const logs: string[] = [];
    const days = await certDaysLeft({
      host: '127.0.0.1', port: 1, servername: 'x', timeoutMs: 500, log: (m) => logs.push(m),
    });
    expect(days).toBeNull();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('EXPIRY_CHECK_FAILED');
  });
});
