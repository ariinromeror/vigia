import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, type FakeRoutes, dockerFixture, startFakeDocker } from '../test/docker-fake.ts';
import { restartApp, startApp, stopApp } from './app-actions.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const routes = (post: number): FakeRoutes => ({
  'GET /containers/vigia-sample-app-1/json': { status: 200, body: dockerFixture('inspect-sample-app.json') },
  'GET /containers/postgres/json': { status: 200, body: dockerFixture('inspect-postgres.json') },
  'POST /containers/vigia-sample-app-1/restart': { status: post },
  'POST /containers/vigia-sample-app-1/stop': { status: post },
  'POST /containers/vigia-sample-app-1/start': { status: post },
  'POST /containers/postgres/restart': { status: 204 },
});

const codeOf = async (p: Promise<unknown>): Promise<string> =>
  ((await p.catch((e: unknown) => e)) as GatekeeperError).code;

describe('app actions', () => {
  it('refuses restart without manageable label (GK_NOT_MANAGEABLE)', async () => {
    fake = await startFakeDocker(routes(204));
    expect(await codeOf(restartApp(fake.socket, 'postgres'))).toBe('GK_NOT_MANAGEABLE');
    expect(fake.calls).toEqual(['GET /containers/postgres/json']);
  });

  it('vigia-db without label is not stopped', async () => {
    fake = await startFakeDocker({
      ...routes(204),
      'GET /containers/vigia-db/json': { status: 200, body: dockerFixture('inspect-postgres.json') },
      'POST /containers/vigia-db/stop': { status: 204 },
    });
    expect(await codeOf(stopApp(fake.socket, 'vigia-db'))).toBe('GK_NOT_MANAGEABLE');
    expect(fake.calls).toEqual(['GET /containers/vigia-db/json']);
  });

  it('a panel piece is refused even with the manageable label', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-db-1/json': { status: 200, body: dockerFixture('inspect-vigia-db.json') },
      'POST /containers/vigia-db-1/restart': { status: 204 },
      'POST /containers/vigia-db-1/stop': { status: 204 },
      'POST /containers/vigia-db-1/start': { status: 204 },
    });
    for (const action of [restartApp, stopApp, startApp]) {
      await expect(action(fake.socket, 'vigia-db-1')).rejects.toMatchObject({
        code: 'GK_NOT_MANAGEABLE',
        message: 'app vigia-db-1 is part of the panel',
      });
    }
    expect(fake.calls).toEqual(Array(3).fill('GET /containers/vigia-db-1/json'));
  });

  it('a panel piece asked by its container id is refused', async () => {
    fake = await startFakeDocker({
      'GET /containers/0a1b2c3d4e5f/json': { status: 200, body: dockerFixture('inspect-vigia-db.json') },
      'POST /containers/0a1b2c3d4e5f/restart': { status: 204 },
    });
    expect(await codeOf(restartApp(fake.socket, '0a1b2c3d4e5f'))).toBe('GK_NOT_MANAGEABLE');
    expect(fake.calls).toEqual(['GET /containers/0a1b2c3d4e5f/json']);
  });

  it('refuses invalid name', async () => {
    fake = await startFakeDocker(routes(204));
    expect(await codeOf(restartApp(fake.socket, '../x'))).toBe('GK_BAD_BODY');
    expect(await codeOf(stopApp(fake.socket, 'a b'))).toBe('GK_BAD_BODY');
    expect(fake.calls).toEqual([]);
  });

  it('calls Docker when the label is present', async () => {
    fake = await startFakeDocker(routes(204));
    await restartApp(fake.socket, 'vigia-sample-app-1');
    await stopApp(fake.socket, 'vigia-sample-app-1');
    await startApp(fake.socket, 'vigia-sample-app-1');
    expect(fake.calls).toEqual([
      'GET /containers/vigia-sample-app-1/json',
      'POST /containers/vigia-sample-app-1/restart',
      'GET /containers/vigia-sample-app-1/json',
      'POST /containers/vigia-sample-app-1/stop',
      'GET /containers/vigia-sample-app-1/json',
      'POST /containers/vigia-sample-app-1/start',
    ]);
  });

  it('treats 304 (already stopped or started) as ok', async () => {
    fake = await startFakeDocker(routes(304));
    await expect(stopApp(fake.socket, 'vigia-sample-app-1')).resolves.toBeUndefined();
    await expect(startApp(fake.socket, 'vigia-sample-app-1')).resolves.toBeUndefined();
  });

  it('throws GK_DOCKER when Docker fails the action and GK_APP_NOT_FOUND for unknown apps', async () => {
    fake = await startFakeDocker(routes(500));
    expect(await codeOf(restartApp(fake.socket, 'vigia-sample-app-1'))).toBe('GK_DOCKER');
    expect(await codeOf(restartApp(fake.socket, 'ghost'))).toBe('GK_APP_NOT_FOUND');
  });
});
