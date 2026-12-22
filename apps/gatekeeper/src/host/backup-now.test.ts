import { type Server, createServer } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { GatekeeperError } from '../errors.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { runBackupNow } from './backup-now.ts';

const servers: Server[] = [];
afterEach(() => {
  servers.splice(0).forEach((s) => { s.close(); });
});

/** A relay that answers `reply` and closes; `received` collects what the client wrote (it must stay empty). */
function relay(reply: string): Promise<{ path: string; received: string[] }> {
  const path = join(tmpTree({}), 'backup-now.sock');
  const received: string[] = [];
  return new Promise((resolve) => {
    const server = createServer((conn) => {
      conn.on('data', (d) => received.push(d.toString()));
      conn.end(reply);
    });
    servers.push(server);
    server.listen(path, () => { resolve({ path, received }); });
  });
}

const codeOf = async (p: Promise<unknown>): Promise<string> => ((await p.catch((e: unknown) => e)) as GatekeeperError).code;

describe('runBackupNow', () => {
  it('says started when the host started the backup', async () => {
    const { path } = await relay('{"result":"started"}\n');
    expect(await runBackupNow(path)).toEqual({ result: 'started' });
  });

  it('says busy when a backup is already running', async () => {
    const { path } = await relay('{"result":"busy"}\n');
    expect(await runBackupNow(path)).toEqual({ result: 'busy' });
  });

  it('writes nothing to the socket: the host never reads what it is sent', async () => {
    const { path, received } = await relay('{"result":"started"}\n');
    await runBackupNow(path);
    expect(received).toEqual([]);
  });

  it('is GK_BACKUP_NOW when the host says failed', async () => {
    const { path } = await relay('{"result":"failed"}\n');
    expect(await codeOf(runBackupNow(path))).toBe('GK_BACKUP_NOW');
  });

  it('is GK_BACKUP_NOW when the answer is not JSON', async () => {
    const { path } = await relay('nonsense\n');
    expect(await codeOf(runBackupNow(path))).toBe('GK_BACKUP_NOW');
  });

  it('is GK_BACKUP_NOW when the answer is a word the gatekeeper does not know', async () => {
    const { path } = await relay('{"result":"rm -rf"}\n');
    expect(await codeOf(runBackupNow(path))).toBe('GK_BACKUP_NOW');
  });

  it('is GK_BACKUP_NOW when the socket does not exist', async () => {
    expect(await codeOf(runBackupNow(join(tmpTree({}), 'none.sock')))).toBe('GK_BACKUP_NOW');
  });
});
