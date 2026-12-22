import { type Server, createServer } from 'node:net';
import { join } from 'node:path';
import { afterEach } from 'vitest';
import { tmpTree } from './tmp-tree.ts';

const servers: Server[] = [];
afterEach(() => {
  servers.splice(0).forEach((s) => { s.close(); });
});

/** A host socket that answers `reply` to whoever connects and closes; removed after each test. */
export function startRelay(reply: string, name = 'relay.sock'): Promise<string> {
  const path = join(tmpTree({}), name);
  return new Promise((resolve) => {
    const server = createServer((conn) => { conn.end(reply); });
    servers.push(server);
    server.listen(path, () => { resolve(path); });
  });
}
