import { DEFAULT_APP_CARD } from '@vigia/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, type FakeRoutes, dockerFixture, startFakeDocker } from '../test/docker-fake.ts';
import { listApps } from './list-apps.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const routes = (): FakeRoutes => ({
  'GET /containers/json?all=1': { status: 200, body: dockerFixture('containers.json') },
  'GET /containers/vigia-api/json': { status: 200, body: dockerFixture('inspect-vigia-api.json') },
  'GET /containers/vigia-worker/json': { status: 200, body: dockerFixture('inspect-vigia-worker.json') },
  'GET /containers/postgres/json': { status: 200, body: dockerFixture('inspect-postgres.json') },
});

describe('listApps', () => {
  it('builds one AppInfo per container with the inspect details', async () => {
    fake = await startFakeDocker(routes());
    const apps = await listApps(fake.socket);
    expect(apps.map((a) => a.name)).toEqual(['vigia-api', 'vigia-worker', 'postgres']);
    expect(apps[0]).toEqual({
      name: 'vigia-api',
      image: 'vigia/api:1',
      state: 'running',
      health: 'healthy',
      manageable: false,
      restartCount: 0,
      startedAt: '2026-12-11T08:00:00.123456789Z',
      cpuPct: null,
      memBytes: null,
      card: { ...DEFAULT_APP_CARD, kind: 'panel' },
    });
  });

  it('restarting container is restarting not exited', async () => {
    fake = await startFakeDocker(routes());
    const worker = (await listApps(fake.socket)).find((a) => a.name === 'vigia-worker');
    expect(worker?.state).toBe('restarting');
    expect(worker?.restartCount).toBe(5);
  });

  it('panel pieces are never manageable, label or not', async () => {
    fake = await startFakeDocker(routes());
    const apps = await listApps(fake.socket);
    expect(apps.map((a) => a.manageable)).toEqual([false, false, false]);
  });

  it('manageable from label for the sample app of the stack', async () => {
    const entry = { Names: ['/vigia-sample-app-1'], Image: 'vigia/sample:1', State: 'running' };
    fake = await startFakeDocker({
      'GET /containers/json?all=1': { status: 200, body: [entry] },
      'GET /containers/vigia-sample-app-1/json': { status: 200, body: dockerFixture('inspect-sample-app.json') },
    });
    const apps = await listApps(fake.socket);
    expect(apps.map((a) => a.manageable)).toEqual([true]);
    expect(apps[0]?.card.kind).toBe('test');
  });

  it('health none when no healthcheck', async () => {
    fake = await startFakeDocker(routes());
    const apps = await listApps(fake.socket);
    expect(apps.map((a) => a.health)).toEqual(['healthy', 'none', 'none']);
  });

  it('startedAt is null for a container that never started', async () => {
    fake = await startFakeDocker(routes());
    expect((await listApps(fake.socket))[2]?.startedAt).toBeNull();
  });

  it('throws GK_DOCKER when the list itself fails', async () => {
    fake = await startFakeDocker({ 'GET /containers/json?all=1': { status: 500, body: {} } });
    const err = await listApps(fake.socket).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_DOCKER');
  });
});
