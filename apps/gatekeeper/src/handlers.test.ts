import { afterEach, describe, expect, it } from 'vitest';
import { buildHandlers } from './handlers.ts';
import { type StreamResult, isStreamResult } from './server/stream-result.ts';
import { type FakeDocker, dockerFixture, startFakeDocker } from './test/docker-fake.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const sampler = { sample: () => Promise.resolve({ marker: 'host' } as never) };

describe('buildHandlers', () => {
  it('serves every op', () => {
    const handlers = buildHandlers(sampler, '/none');
    expect(Object.keys(handlers).sort()).toEqual(
      ['getAppMetrics', 'getHostStatus', 'listApps', 'restartApp', 'startApp', 'stopApp', 'streamLogs'],
    );
  });

  it('actions answer {ok:true} and read the name from the body', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-sample-app-1/json': { status: 200, body: dockerFixture('inspect-sample-app.json') },
      'POST /containers/vigia-sample-app-1/stop': { status: 204 },
    });
    const handlers = buildHandlers(sampler, fake.socket);
    expect(await handlers.stopApp?.({ name: 'vigia-sample-app-1' })).toEqual({ ok: true });
    expect(await handlers.getHostStatus?.({})).toEqual({ marker: 'host' });
  });

  it('listApps and getAppMetrics go to Docker', async () => {
    fake = await startFakeDocker({
      'GET /containers/json?all=1': { status: 200, body: [] },
      'GET /containers/vigia-api/json': { status: 200, body: dockerFixture('inspect-vigia-api.json') },
      'GET /containers/vigia-api/stats?stream=false&one-shot=true': { status: 200, body: dockerFixture('stats-vigia-api.json') },
    });
    const handlers = buildHandlers(sampler, fake.socket);
    expect(await handlers.listApps?.({})).toEqual([]);
    expect(((await handlers.getAppMetrics?.({ name: 'vigia-api' })) as { memBytes: number }).memBytes).toBe(100000000);
  });

  it('streamLogs returns a stream result with the log lines', async () => {
    const at = '2026-05-01T10:00:00.000000000Z';
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': { status: 200, body: { Config: { Tty: true } } },
      'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=20&follow=1': {
        status: 200,
        raw: Buffer.from(`${at} hi\n`),
      },
    });
    const result = await buildHandlers(sampler, fake.socket).streamLogs?.({ name: 'vigia-api', tail: 20 });
    expect(isStreamResult(result)).toBe(true);
    const lines: unknown[] = [];
    for await (const line of (result as StreamResult).items) lines.push(line);
    expect(lines).toEqual([{ at, stream: 'stdout', text: 'hi' }]);
  });
});
