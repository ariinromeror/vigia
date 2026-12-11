import { type Server, type Socket, createServer } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tmpTree } from '../../test/tmp-tree.ts';
import type { JournalEntry } from './parse-journal-line.ts';
import { startJournalReader } from './journal-reader.ts';

const servers: Server[] = [];
const stops: (() => void)[] = [];
afterEach(() => {
  stops.splice(0).forEach((s) => { s(); });
  servers.splice(0).forEach((s) => { s.close(); });
});

const entryLine = (cursor: string, message = 'hello') =>
  `${JSON.stringify({ __CURSOR: cursor, __REALTIME_TIMESTAMP: '1797028855273375', MESSAGE: message, PRIORITY: '3' })}\n`;

function listen(path: string, onConn: (s: Socket) => void): Promise<Server> {
  return new Promise((resolve) => {
    const server = createServer(onConn);
    servers.push(server);
    server.listen(path, () => { resolve(server); });
  });
}

function start(path: string) {
  const entries: JournalEntry[] = [];
  const log = vi.fn();
  const reader = startJournalReader({
    socketPath: path, onEntry: (e) => entries.push(e), log, backoffMs: [10, 20], unavailableRetryMs: 20,
  });
  stops.push(() => { reader.stop(); });
  return { entries, log };
}

const until = (cond: () => boolean) => vi.waitFor(() => { if (!cond()) throw new Error('not yet'); }, { timeout: 3000, interval: 10 });

describe('startJournalReader', () => {
  it('delivers entries, even when a line is split across chunks', async () => {
    const path = join(tmpTree({}), 'j.sock');
    await listen(path, (s) => {
      const line = entryLine('c1');
      s.write(line.slice(0, 20));
      setTimeout(() => { s.write(line.slice(20) + 'not json\n' + entryLine('c2')); }, 20);
    });
    const { entries } = start(path);
    await until(() => entries.length === 2);
    expect(entries.map((e) => e.cursor)).toEqual(['c1', 'c2']);
  });

  it('missing socket logs once and retries', async () => {
    const path = join(tmpTree({}), 'j.sock');
    const { entries, log } = start(path);
    await new Promise((r) => setTimeout(r, 120));
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('GK_JOURNAL_UNAVAILABLE'));
    await listen(path, (s) => { s.write(entryLine('c1')); });
    await until(() => entries.length === 1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('reconnects after the relay closes', async () => {
    const path = join(tmpTree({}), 'j.sock');
    let n = 0;
    await listen(path, (s) => { s.end(entryLine(`c${String(++n)}`)); });
    const { entries } = start(path);
    await until(() => entries.length >= 2);
    expect(entries.slice(0, 2).map((e) => e.cursor)).toEqual(['c1', 'c2']);
  });

  it('line over 64 KB is dropped', async () => {
    const path = join(tmpTree({}), 'j.sock');
    await listen(path, (s) => { s.write(entryLine('big', 'x'.repeat(70_000)) + entryLine('small')); });
    const { entries } = start(path);
    await until(() => entries.length >= 1);
    expect(entries.map((e) => e.cursor)).toEqual(['small']);
  });

  it('endless data without a newline is dropped until the next line break', async () => {
    const path = join(tmpTree({}), 'j.sock');
    await listen(path, (s) => {
      s.write('y'.repeat(40_000));
      setTimeout(() => { s.write('y'.repeat(40_000)); }, 10);
      setTimeout(() => { s.write(`tail\n${entryLine('after')}`); }, 40);
    });
    const { entries } = start(path);
    await until(() => entries.length >= 1);
    expect(entries.map((e) => e.cursor)).toEqual(['after']);
  });
});
