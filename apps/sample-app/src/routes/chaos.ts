import type { ServerResponse } from 'node:http';
import { sendJson } from './orders.ts';

export interface ChaosDeps {
  err: (s: string) => void;
  exit: (code: number) => void;
  slowMs: number;
  memoryCapBytes: number | undefined;
}

const STEP_BYTES = 1024 * 1024;
// Kept on purpose: this is the leak.
const held: Buffer[] = [];

const heldBytes = () => held.reduce((n, b) => n + b.length, 0);

async function leak(cap: number | undefined): Promise<void> {
  // Without a cap it grows until the container memory limit kills it.
  while (cap === undefined || heldBytes() < cap) {
    held.push(Buffer.alloc(STEP_BYTES, 1));
    await new Promise<void>((r) => setImmediate(r));
  }
}

/** Handles /chaos/* routes. Returns false when the path is not one of them. */
export async function handleChaos(path: string, res: ServerResponse, deps: ChaosDeps): Promise<boolean> {
  switch (path) {
    case '/chaos/error':
      deps.err(`${new Error('Unhandled failure while building the order list').stack ?? ''}\n`);
      sendJson(res, 500, { error: 'internal' });
      return true;
    case '/chaos/db':
      deps.err('Error: connect ECONNREFUSED 10.0.0.5:5432 (database "orders")\n');
      sendJson(res, 500, { error: 'database unavailable' });
      return true;
    case '/chaos/slow':
      await new Promise<void>((r) => setTimeout(r, deps.slowMs));
      sendJson(res, 200, { status: 'slow ok' });
      return true;
    case '/chaos/memory':
      await leak(deps.memoryCapBytes);
      sendJson(res, 200, { heldBytes: heldBytes() });
      return true;
    case '/chaos/crash':
      res.on('finish', () => { deps.exit(1); });
      sendJson(res, 200, { status: 'crashing' });
      return true;
    default:
      return false;
  }
}
