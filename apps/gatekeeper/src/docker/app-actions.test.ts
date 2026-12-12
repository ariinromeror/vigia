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
  'GET /containers/vigia-api/json': { status: 200, body: dockerFixture('inspect-vigia-api.json') },
  'GET /containers/postgres/json': { status: 200, body: dockerFixture('inspect-postgres.json') },
  'POST /containers/vigia-api/restart': { status: post },
  'POST /containers/vigia-api/stop': { status: post },
  'POST /containers/vigia-api/start': { status: post },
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

  it('refuses invalid name', async () => {
    fake = await startFakeDocker(routes(204));
    expect(await codeOf(restartApp(fake.socket, '../x'))).toBe('GK_BAD_BODY');
    expect(await codeOf(stopApp(fake.socket, 'a b'))).toBe('GK_BAD_BODY');
    expect(fake.calls).toEqual([]);
  });

  it('calls Docker when the label is present', async () => {
    fake = await startFakeDocker(routes(204));
    await restartApp(fake.socket, 'vigia-api');
    await stopApp(fake.socket, 'vigia-api');
    await startApp(fake.socket, 'vigia-api');
    expect(fake.calls).toEqual([
      'GET /containers/vigia-api/json',
      'POST /containers/vigia-api/restart',
      'GET /containers/vigia-api/json',
      'POST /containers/vigia-api/stop',
      'GET /containers/vigia-api/json',
      'POST /containers/vigia-api/start',
    ]);
  });

  it('treats 304 (already stopped or started) as ok', async () => {
    fake = await startFakeDocker(routes(304));
    await expect(stopApp(fake.socket, 'vigia-api')).resolves.toBeUndefined();
    await expect(startApp(fake.socket, 'vigia-api')).resolves.toBeUndefined();
  });

  it('throws GK_DOCKER when Docker fails the action and GK_APP_NOT_FOUND for unknown apps', async () => {
    fake = await startFakeDocker(routes(500));
    expect(await codeOf(restartApp(fake.socket, 'vigia-api'))).toBe('GK_DOCKER');
    expect(await codeOf(restartApp(fake.socket, 'ghost'))).toBe('GK_APP_NOT_FOUND');
  });
});
