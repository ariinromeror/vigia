import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A key that passes the format check. Tests only; it opens nothing. */
export const TEST_KEY = `vgr_${'A1b2C3d4'.repeat(5)}abc`;

/** A fresh HOME with a safe config (folder 700, file 600) pointing at `url`. */
export function homeWithConfig(url: string, key: string = TEST_KEY): string {
  const home = mkdtempSync(join(tmpdir(), 'reparar-home-'));
  const dir = join(home, '.config', 'vigia');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(join(dir, 'repairer.env'), `VIGIA_URL=${url}\nVIGIA_REPAIRER_KEY=${key}\n`, { mode: 0o600 });
  return home;
}

export interface SeenRequest {
  method: string;
  url: string;
  auth: string | undefined;
  body: string;
}
export interface FakeReply {
  status: number;
  body: unknown;
}

/** A local HTTP server that records each request and answers with `reply(request)`. */
export async function fakeServer(
  reply: (req: SeenRequest) => FakeReply,
): Promise<{ url: string; seen: SeenRequest[]; close: () => Promise<void> }> {
  const seen: SeenRequest[] = [];
  const server: Server = createServer((req: IncomingMessage, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => {
      const entry = { method: req.method ?? '', url: req.url ?? '', auth: req.headers.authorization, body };
      seen.push(entry);
      const answer = reply(entry);
      res.writeHead(answer.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(answer.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    seen,
    close: () => new Promise((resolve) => server.close(() => { resolve(); })),
  };
}
