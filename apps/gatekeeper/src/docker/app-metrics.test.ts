import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, dockerFixture, startFakeDocker } from '../test/docker-fake.ts';
import { getAppMetrics } from './app-metrics.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const STATS = 'GET /containers/vigia-api/stats?stream=false&one-shot=true';
const INSPECT = 'GET /containers/vigia-api/json';

const start = (stats: unknown) =>
  startFakeDocker({
    [INSPECT]: { status: 200, body: dockerFixture('inspect-vigia-api.json') },
    [STATS]: { status: 200, body: stats },
  });

describe('getAppMetrics', () => {
  it('fills cpuPct and memBytes from the stats', async () => {
    fake = await start(dockerFixture('stats-vigia-api.json'));
    const app = await getAppMetrics(fake.socket, 'vigia-api');
    // cpu delta 100M / system delta 1G * 2 cpus * 100
    expect(app.cpuPct).toBeCloseTo(20, 6);
    // usage 100 MiB minus inactive_file 4857600
    expect(app.memBytes).toBe(104857600 - 4857600);
    expect(app.name).toBe('vigia-api');
    expect(app.state).toBe('running');
  });

  it('cpuPct is 0 when system delta is not positive', async () => {
    const stats = dockerFixture('stats-vigia-api.json') as { precpu_stats: { system_cpu_usage: number } };
    stats.precpu_stats.system_cpu_usage = 20000000000;
    fake = await start(stats);
    expect((await getAppMetrics(fake.socket, 'vigia-api')).cpuPct).toBe(0);
  });

  it('memBytes falls back to cache and never goes below 0', async () => {
    fake = await start({ ...(dockerFixture('stats-vigia-api.json') as object), memory_stats: { usage: 10, stats: { cache: 4 } } });
    expect((await getAppMetrics(fake.socket, 'vigia-api')).memBytes).toBe(6);
    await fake.close();
    fake = await start({ ...(dockerFixture('stats-vigia-api.json') as object), memory_stats: { usage: 10, stats: { cache: 99 } } });
    expect((await getAppMetrics(fake.socket, 'vigia-api')).memBytes).toBe(0);
  });

  it('refuses an invalid name with GK_BAD_BODY without calling Docker', async () => {
    fake = await start({});
    const err = await getAppMetrics(fake.socket, '../etc').catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_BAD_BODY');
    expect(fake.calls).toEqual([]);
  });

  it('throws GK_APP_NOT_FOUND for an unknown container', async () => {
    fake = await start({});
    const err = await getAppMetrics(fake.socket, 'ghost').catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_APP_NOT_FOUND');
  });
});
