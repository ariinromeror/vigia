import { type IncomingMessage, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signRequest } from '@vigia/shared/signing';
import { createUsageTracker } from '../docker/app-usage.ts';
import { GatekeeperError } from '../errors.ts';
import { buildHandlers } from '../handlers.ts';
import { type FakeDocker, startFakeDocker } from '../test/docker-fake.ts';
import { type Harness, SECRET, startHarness } from '../test/http-harness.ts';
import { streamResult } from './stream-result.ts';

let h: Harness;
let fake: FakeDocker | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  await h.close();
  await fake?.close();
  fake = undefined;
});

const OP = '/v1/ops/streamLogs';
const BODY = JSON.stringify({ name: 'vigia-api', tail: 5 });
const AT = '2026-05-01T10:00:00.000000000Z';

function open(signed: boolean): Promise<IncomingMessage> {
  const { port } = h.server.address() as AddressInfo;
  const headers: Record<string, string> = { 'content-length': String(Buffer.byteLength(BODY)) };
  if (signed) Object.assign(headers, signRequest(SECRET, { audience: 'gatekeeper', method: 'POST', path: OP, body: BODY }, () => h.clock.ms));
  return new Promise((resolve, reject) => {
    const req = request({ port, host: '127.0.0.1', path: OP, method: 'POST', headers }, resolve);
    req.on('error', reject);
    req.end(BODY);
  });
}

async function readText(res: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  for await (const c of res) parts.push(c as Buffer);
  return Buffer.concat(parts).toString('utf8');
}

describe('gatekeeper http server streams', () => {
  it('streams ndjson lines', async () => {
    const lines = [{ at: AT, stream: 'stdout', text: 'one' }, { at: AT, stream: 'stderr', text: 'two' }];
    async function* items() {
      await Promise.resolve();
      yield* lines;
    }
    h = await startHarness({ handlers: { streamLogs: () => Promise.resolve(streamResult(items())) } });
    const res = await open(true);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/x-ndjson');
    expect(res.headers['transfer-encoding']).toBe('chunked');
    const text = await readText(res);
    expect(text.trim().split('\n').map((l) => JSON.parse(l) as unknown)).toEqual(lines);
  });

  it('aborts the docker stream when the client disconnects', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': { status: 200, body: { Config: { Tty: true } } },
      'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=5&follow=1': {
        status: 200,
        raw: Buffer.from(`${AT} first\n`),
        hold: true,
      },
    });
    const sampler = { sample: () => Promise.resolve({} as never) };
    const usage = { tracker: createUsageTracker(180_000), now: Date.now };
    h = await startHarness({ handlers: buildHandlers(sampler, fake.socket, usage, { backupNowSocket: '/none', imagesInUseSocket: '/none' }) });
    const res = await open(true);
    const first = await new Promise<string>((resolve) => res.once('data', (c: Buffer) => {
        resolve(c.toString('utf8'));
      }));
    expect(first).toContain('first');
    res.destroy();
    await vi.waitFor(() => {
      expect(fake?.dropped).toBe(1);
    });
  });

  it('logs GK_DOCKER and closes the stream when it fails after starting', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    async function* broken() {
      await Promise.resolve();
      yield { at: AT, stream: 'stdout', text: 'ok' };
      throw new GatekeeperError('GK_DOCKER', 'docker: boom');
    }
    h = await startHarness({ handlers: { streamLogs: () => Promise.resolve(streamResult(broken())) } });
    const text = await readText(await open(true));
    expect(text.trim().split('\n')).toHaveLength(1);
    expect(spy.mock.calls.flat().join(' ')).toContain('GK_DOCKER');
  });

  it('unsigned stream request is rejected 401', async () => {
    h = await startHarness({ handlers: { streamLogs: () => Promise.resolve(streamResult((async function* () {})())) } });
    const res = await open(false);
    expect(res.statusCode).toBe(401);
    expect(await readText(res)).toContain('GK_UNSIGNED');
  });
});
