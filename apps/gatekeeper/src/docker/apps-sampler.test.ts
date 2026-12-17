import { afterEach, describe, expect, it, vi } from 'vitest';
import { type FakeDocker, type FakeRoutes, dockerFixture, startFakeDocker } from '../test/docker-fake.ts';
import { createUsageTracker } from './app-usage.ts';
import { USAGE_EVERY_MS, USAGE_MAX_AGE_MS, createAppsSampler } from './apps-sampler.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const T0 = Date.parse('2026-12-17T10:00:00Z');
const MEM = 104857600 - 4857600;
const statsPath = (name: string) => `GET /containers/${name}/stats?stream=false&one-shot=true`;
const stats = () => ({ status: 200, body: dockerFixture('stats-vigia-api.json') });
const inspect = () => ({ status: 200, body: dockerFixture('inspect-sample-app.json') });
const entry = (name: string, state = 'running') => ({ Names: [`/${name}`], Image: 'vigia/sample:1', State: state });

/** A fake Docker with these containers, and a sampler on a clock the test moves. */
async function start(entries: ReturnType<typeof entry>[], usageTimeoutMs?: number) {
  const routes: FakeRoutes = { 'GET /containers/json?all=1': { status: 200, body: entries } };
  for (const { Names } of entries) {
    const name = (Names[0] ?? '').slice(1);
    routes[`GET /containers/${name}/json`] = inspect();
    routes[statsPath(name)] = stats();
  }
  fake = await startFakeDocker(routes);
  const clock = { now: T0 };
  const log = vi.fn<(line: string) => void>();
  const sample = createAppsSampler({
    socket: fake.socket,
    tracker: createUsageTracker(USAGE_MAX_AGE_MS),
    now: () => clock.now,
    log,
    usageTimeoutMs,
  });
  const at = (seconds: number) => {
    clock.now = T0 + seconds * 1000;
    return sample();
  };
  return { fake, routes, log, at };
}

const statsCalls = (calls: string[]) => calls.filter((c) => c.includes('/stats'));

describe('createAppsSampler', () => {
  it('reads the usage once a minute, not on every report', async () => {
    const { fake, at } = await start([entry('web'), entry('db')]);
    for (const s of [0, 15, 30, 45, 60]) await at(s);
    expect(USAGE_EVERY_MS).toBe(60_000);
    expect(statsCalls(fake.calls).filter((c) => c === statsPath('web'))).toHaveLength(2);
    expect(statsCalls(fake.calls).filter((c) => c === statsPath('db'))).toHaveLength(2);
  });

  it('every report carries the last reading', async () => {
    const { at } = await start([entry('web')]);
    await at(0);
    const snapshot = await at(15);
    expect(snapshot.at).toBe('2026-12-17T10:00:15.000Z');
    expect(snapshot.apps).toMatchObject([{ name: 'web', memBytes: MEM, cpuPct: null }]);
  });

  it('a stopped app has no usage', async () => {
    const { fake, at } = await start([entry('old', 'exited')]);
    const snapshot = await at(0);
    expect(snapshot.apps).toMatchObject([{ name: 'old', state: 'exited', memBytes: null, cpuPct: null }]);
    expect(statsCalls(fake.calls)).toEqual([]);
  });

  it('one container failing does not stop the others', async () => {
    const { routes, log, at } = await start([entry('web'), entry('db')]);
    routes[statsPath('db')] = { status: 500, body: { message: 'boom' } };
    const snapshot = await at(0);
    expect(snapshot.apps).toMatchObject([
      { name: 'web', memBytes: MEM },
      { name: 'db', memBytes: null },
    ]);
    expect(log).toHaveBeenCalledWith('GK_USAGE_FAILED usage of db could not be read');
  });

  it('a reading Docker never finishes is given up, and the report still goes out', async () => {
    const { fake, routes, log, at } = await start([entry('web'), entry('db')], 100);
    routes[statsPath('db')] = { status: 200, hold: true };
    const snapshot = await at(0);
    expect(snapshot.apps).toMatchObject([
      { name: 'web', memBytes: MEM },
      { name: 'db', memBytes: null },
    ]);
    expect(log).toHaveBeenCalledWith('GK_USAGE_FAILED usage of db could not be read');
    await vi.waitFor(() => {
      expect(fake.dropped).toBe(1);
    });
  });

  it('asks Docker for one reading only', async () => {
    const { fake, at } = await start([entry('web')]);
    await at(0);
    expect(statsCalls(fake.calls)).toEqual(['GET /containers/web/stats?stream=false&one-shot=true']);
  });
});
