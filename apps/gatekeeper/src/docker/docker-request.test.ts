import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, startFakeDocker } from '../test/docker-fake.ts';
import { dockerJson, dockerRequest } from './docker-request.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const codeOf = async (p: Promise<unknown>): Promise<string> => {
  const err = await p.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperError);
  return (err as GatekeeperError).code;
};

describe('dockerRequest', () => {
  it('returns the raw response from the socket', async () => {
    fake = await startFakeDocker({ 'GET /ping': { status: 200, raw: Buffer.from('OK') } });
    const res = await dockerRequest(fake.socket, 'GET', '/ping');
    expect(res.statusCode).toBe(200);
    res.resume();
  });

  it('throws GK_DOCKER when the socket does not exist', async () => {
    expect(await codeOf(dockerRequest('/nonexistent/docker.sock', 'GET', '/ping'))).toBe('GK_DOCKER');
  });

  it('throws GK_DOCKER when the request is aborted', async () => {
    fake = await startFakeDocker({});
    const controller = new AbortController();
    controller.abort();
    expect(await codeOf(dockerRequest(fake.socket, 'GET', '/ping', { signal: controller.signal }))).toBe('GK_DOCKER');
  });
});

describe('dockerJson', () => {
  it('parses a 2xx JSON body', async () => {
    fake = await startFakeDocker({ 'GET /x': { status: 200, body: { a: 1 } } });
    expect(await dockerJson(fake.socket, 'GET', '/x')).toEqual({ a: 1 });
  });

  it('maps 404 to GK_APP_NOT_FOUND and other failures to GK_DOCKER', async () => {
    fake = await startFakeDocker({ 'GET /boom': { status: 500, body: {} } });
    expect(await codeOf(dockerJson(fake.socket, 'GET', '/missing'))).toBe('GK_APP_NOT_FOUND');
    expect(await codeOf(dockerJson(fake.socket, 'GET', '/boom'))).toBe('GK_DOCKER');
  });

  it('throws GK_DOCKER when the body is not JSON', async () => {
    fake = await startFakeDocker({ 'GET /bad': { status: 200, raw: Buffer.from('<html>') } });
    expect(await codeOf(dockerJson(fake.socket, 'GET', '/bad'))).toBe('GK_DOCKER');
  });

  it('treats an empty 2xx body as null', async () => {
    fake = await startFakeDocker({ 'POST /empty': { status: 204 } });
    expect(await dockerJson(fake.socket, 'POST', '/empty')).toBeNull();
  });
});
