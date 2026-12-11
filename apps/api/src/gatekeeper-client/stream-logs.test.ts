import { afterEach, expect, it } from 'vitest';
import type { LogLine } from '@vigia/shared';
import { GatekeeperOpError } from './errors.ts';
import { type FakeGatekeeper, type FakeHandler, startFakeGatekeeper } from './fake-gatekeeper.ts';
import { streamGatekeeperLogs } from './stream-logs.ts';

let fake: FakeGatekeeper | undefined;
const line = (text: string): LogLine => ({ at: '2026-01-01T00:00:00.000Z', stream: 'stdout', text });
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function setup(handler: FakeHandler): Promise<FakeGatekeeper> {
  fake = await startFakeGatekeeper(handler);
  return fake;
}

async function collect(source: AsyncIterable<LogLine>): Promise<LogLine[]> {
  const out: LogLine[] = [];
  for await (const item of source) out.push(item);
  return out;
}

afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

it('sends name and tail to streamLogs and reads every line', async () => {
  const seen: { url?: string | undefined; body?: string } = {};
  const gk = await setup((req, res, body) => {
    seen.url = req.url;
    seen.body = body;
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.end(`${JSON.stringify(line('a'))}\n\n${JSON.stringify(line('b'))}\n`);
  });
  const lines = await collect(streamGatekeeperLogs(gk, 'web', 50, new AbortController().signal));
  expect(lines.map((l) => l.text)).toStrictEqual(['a', 'b']);
  expect(seen).toStrictEqual({ url: '/v1/ops/streamLogs', body: '{"name":"web","tail":50}' });
});

it('joins a json line that arrives split in two packets', async () => {
  const whole = `${JSON.stringify(line('split line'))}\n`;
  const gk = await setup((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.write(whole.slice(0, 20));
    setTimeout(() => {
      res.write(whole.slice(20));
      res.end(`${JSON.stringify(line('next'))}\n`);
    }, 50);
  });
  const lines = await collect(streamGatekeeperLogs(gk, 'web', 10, new AbortController().signal));
  expect(lines.map((l) => l.text)).toStrictEqual(['split line', 'next']);
});

it('stops without error on abort and the server sees the connection close', async () => {
  let closed: () => void = () => undefined;
  const serverSawClose = new Promise<void>((resolve) => {
    closed = resolve;
  });
  const gk = await setup((_req, res) => {
    res.on('close', closed);
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.write(`${JSON.stringify(line('first'))}\n`);
  });
  const abort = new AbortController();
  const lines: LogLine[] = [];
  for await (const item of streamGatekeeperLogs(gk, 'web', 10, abort.signal)) {
    lines.push(item);
    abort.abort();
  }
  expect(lines.map((l) => l.text)).toStrictEqual(['first']);
  await Promise.race([serverSawClose, wait(2000).then(() => Promise.reject(new Error('server never saw close')))]);
});

it('does not time out a long stream after the headers arrived', async () => {
  const gk = await setup((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.flushHeaders();
    setTimeout(() => res.end(`${JSON.stringify(line('late'))}\n`), 150);
  });
  const lines = await collect(streamGatekeeperLogs({ ...gk, timeoutMs: 50 }, 'web', 10, new AbortController().signal));
  expect(lines.map((l) => l.text)).toStrictEqual(['late']);
});

it('maps a 404 to GatekeeperOpError', async () => {
  const gk = await setup((_req, res) => {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: { code: 'GK_APP_NOT_FOUND', message: 'm' } }));
  });
  const err = await collect(streamGatekeeperLogs(gk, 'nope', 10, new AbortController().signal)).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperOpError);
  expect(err).toMatchObject({ code: 'GK_APP_NOT_FOUND', status: 404 });
});

it('fails with GATEKEEPER_UNAVAILABLE on a line that is not a LogLine', async () => {
  const gk = await setup((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.end('{"nope":1}\n');
  });
  const err = await collect(streamGatekeeperLogs(gk, 'web', 10, new AbortController().signal)).catch((e: unknown) => e);
  expect(err).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE' });
});
