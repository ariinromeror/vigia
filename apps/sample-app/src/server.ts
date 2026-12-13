import { createServer as createHttpServer, type Server } from 'node:http';
import { handleChaos } from './routes/chaos.ts';
import { handleOrders, sendJson } from './routes/orders.ts';

export interface SampleOptions {
  chaos: boolean;
  memoryCapBytes?: number;
  slowMs?: number;
  exit?: (code: number) => void;
  log?: (s: string) => void;
  err?: (s: string) => void;
}

export function createServer(opts: SampleOptions): Server {
  const log = opts.log ?? ((s) => process.stdout.write(s));
  const deps = {
    err: opts.err ?? ((s: string) => process.stderr.write(s)),
    exit: opts.exit ?? ((code: number) => process.exit(code)),
    slowMs: opts.slowMs ?? 5000,
    memoryCapBytes: opts.memoryCapBytes,
  };
  return createHttpServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    log(`${req.method ?? 'GET'} ${path}\n`);
    void (async () => {
      const handled =
        handleOrders(path, res) || (opts.chaos && (await handleChaos(path, res, deps)));
      if (!handled) sendJson(res, 404, { error: 'not found' });
    })();
  });
}
