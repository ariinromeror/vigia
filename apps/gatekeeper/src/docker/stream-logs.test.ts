import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, startFakeDocker } from '../test/docker-fake.ts';
import { streamLogs } from './stream-logs.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const AT = '2026-05-01T10:00:00.000000000Z';
const LOGS = 'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=50&follow=1';
const inspect = (tty: boolean) => ({ status: 200, body: { Config: { Tty: tty } } });

function frame(stream: number, text: string): Buffer {
  const payload = Buffer.from(text);
  const header = Buffer.alloc(8);
  header[0] = stream;
  header.writeUInt32BE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

async function collect(it: AsyncIterable<unknown>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const x of it) out.push(x);
  return out;
}

describe('streamLogs', () => {
  it('demuxes the logs of a container without tty', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': inspect(false),
      [LOGS]: { status: 200, raw: Buffer.concat([frame(1, `${AT} up\n`), frame(2, `${AT} warn\n`)]) },
    });
    expect(await collect(streamLogs(fake.socket, 'vigia-api', 50))).toEqual([
      { at: AT, stream: 'stdout', text: 'up' },
      { at: AT, stream: 'stderr', text: 'warn' },
    ]);
  });

  it('splits by newline when the container has a tty', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': inspect(true),
      [LOGS]: { status: 200, raw: Buffer.from(`${AT} a\n${AT} b\n`) },
    });
    const lines = (await collect(streamLogs(fake.socket, 'vigia-api', 50))) as { text: string }[];
    expect(lines.map((l) => l.text)).toEqual(['a', 'b']);
  });

  it('with sinceS asks for tail=all and since', async () => {
    const since = 'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=all&since=1700&follow=1';
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': inspect(true),
      [since]: { status: 200, raw: Buffer.from(`${AT} a\n`) },
    });
    const lines = (await collect(streamLogs(fake.socket, 'vigia-api', 50, undefined, 1700))) as { text: string }[];
    expect(lines.map((l) => l.text)).toEqual(['a']);
  });

  it('rejects an invalid name with GK_BAD_BODY', async () => {
    await expect(collect(streamLogs('/nowhere', '../x', 50))).rejects.toMatchObject({ code: 'GK_BAD_BODY' });
  });

  it('unknown container is GK_APP_NOT_FOUND', async () => {
    fake = await startFakeDocker({});
    const err = await collect(streamLogs(fake.socket, 'ghost', 50)).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).code).toBe('GK_APP_NOT_FOUND');
  });

  it('logs answering 404 is GK_APP_NOT_FOUND', async () => {
    fake = await startFakeDocker({ 'GET /containers/vigia-api/json': inspect(false) });
    await expect(collect(streamLogs(fake.socket, 'vigia-api', 50))).rejects.toMatchObject({ code: 'GK_APP_NOT_FOUND' });
  });

  it('stops when the signal aborts', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': inspect(true),
      [LOGS]: { status: 200, raw: Buffer.from(`${AT} a\n`) },
    });
    const ctl = new AbortController();
    ctl.abort();
    await expect(collect(streamLogs(fake.socket, 'vigia-api', 50, ctl.signal))).rejects.toBeDefined();
  });
});

describe('streamLogs without follow', () => {
  it('asks Docker for follow=0 and ends by itself', async () => {
    const path = 'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=200&follow=0';
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': inspect(true),
      [path]: { status: 200, raw: Buffer.from(`${AT} a\n`) },
    });
    const lines = (await collect(streamLogs(fake.socket, 'vigia-api', 200, undefined, undefined, false))) as { text: string }[];
    expect(lines.map((l) => l.text)).toEqual(['a']);
  });
});
