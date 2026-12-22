import { afterEach, expect, it } from 'vitest';
import { GatekeeperUnavailableError } from './errors.ts';
import { type FakeGatekeeper, type FakeHandler, startFakeGatekeeper } from './fake-gatekeeper.ts';
import { readGatekeeperLogs } from './read-logs.ts';

let fake: FakeGatekeeper | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const AT = '2026-05-01T10:00:00.000Z';
const reply =
  (data: unknown): FakeHandler =>
  (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, data }));
  };

it('asks the readLogs op and returns the lines', async () => {
  const seen: { url?: string | undefined; body?: string } = {};
  fake = await startFakeGatekeeper((req, res, body) => {
    seen.url = req.url;
    seen.body = body;
    reply({ lines: [{ at: AT, stream: 'stdout', text: 'boom' }] })(req, res, body);
  });
  const lines = await readGatekeeperLogs(fake, 'vigia-api', 200);
  expect(lines).toEqual([{ at: AT, stream: 'stdout', text: 'boom' }]);
  expect(seen).toEqual({ url: '/v1/ops/readLogs', body: '{"name":"vigia-api","tail":200}' });
});

it('rejects an answer that is not { lines }', async () => {
  fake = await startFakeGatekeeper(reply({ rows: [] }));
  await expect(readGatekeeperLogs(fake, 'vigia-api', 200)).rejects.toBeInstanceOf(GatekeeperUnavailableError);
});
