import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, dockerFixture, startFakeDocker } from '../test/docker-fake.ts';
import { getAppMetrics } from './app-metrics.ts';
import { type StatsResult, createUsageTracker } from './app-usage.ts';
import { USAGE_MAX_AGE_MS } from './apps-sampler.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const INSPECT = 'GET /containers/vigia-api/json';
const NOW = 1_000_000;
// The startedAt of inspect-vigia-api.json: a reading only counts for that run of the container.
const STARTED = (dockerFixture('inspect-vigia-api.json') as { State: { StartedAt: string } }).State.StartedAt;

const start = () => startFakeDocker({ [INSPECT]: { status: 200, body: dockerFixture('inspect-vigia-api.json') } });
const empty = () => createUsageTracker(USAGE_MAX_AGE_MS);

describe('getAppMetrics', () => {
  it('takes the usage from the tracker, without asking Docker for stats', async () => {
    fake = await start();
    const tracker = empty();
    tracker.record('vigia-api', STARTED, dockerFixture('stats-vigia-api.json') as StatsResult, NOW);
    const app = await getAppMetrics(fake.socket, 'vigia-api', tracker, NOW);
    expect(app.memBytes).toBe(104857600 - 4857600);
    expect(app.name).toBe('vigia-api');
    expect(app.state).toBe('running');
    expect(fake.calls).toEqual([INSPECT]);
  });

  it('no reading gives null usage', async () => {
    fake = await start();
    const app = await getAppMetrics(fake.socket, 'vigia-api', empty(), NOW);
    expect([app.cpuPct, app.memBytes]).toEqual([null, null]);
  });

  it('refuses an invalid name with GK_BAD_BODY without calling Docker', async () => {
    fake = await start();
    const err = await getAppMetrics(fake.socket, '../etc', empty(), NOW).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_BAD_BODY');
    expect(fake.calls).toEqual([]);
  });

  it('throws GK_APP_NOT_FOUND for an unknown container', async () => {
    fake = await start();
    const err = await getAppMetrics(fake.socket, 'ghost', empty(), NOW).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_APP_NOT_FOUND');
  });
});
