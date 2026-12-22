import { afterEach, describe, expect, it } from 'vitest';
import { createApi } from './api.ts';
import { RepairCliError } from './errors.ts';
import { TEST_KEY, fakeServer } from './test-helpers.ts';

let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

async function codeOf(promise: Promise<unknown>): Promise<{ code: string; text: string }> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof RepairCliError) return { code: err.code, text: String(err) };
    throw err;
  }
  return { code: 'NO_ERROR', text: '' };
}

describe('createApi', () => {
  it('sends the key as a Bearer header and returns the JSON', async () => {
    const server = await fakeServer(() => ({ status: 200, body: { prefix: 'vgr_A1b2' } }));
    close = server.close;
    const api = createApi({ url: server.url, key: TEST_KEY });
    expect(await api.get('/api/repairer/whoami')).toEqual({ prefix: 'vgr_A1b2' });
    expect(server.seen[0]?.auth).toBe(`Bearer ${TEST_KEY}`);
  });

  it('posts a JSON body', async () => {
    const server = await fakeServer(() => ({ status: 201, body: { added: true } }));
    close = server.close;
    const api = createApi({ url: server.url, key: TEST_KEY });
    await api.post('/api/repairer/repairs/x/notes', { text: 'hola' });
    expect(server.seen[0]?.method).toBe('POST');
    expect(JSON.parse(server.seen[0]?.body ?? '')).toEqual({ text: 'hola' });
  });

  it('401 is REPAIR_CLI_KEY_INVALID with the words Claude must say, and never shows the key', async () => {
    const server = await fakeServer(() => ({ status: 401, body: { error: `bad ${TEST_KEY}` } }));
    close = server.close;
    const failure = await codeOf(createApi({ url: server.url, key: TEST_KEY }).get('/api/repairer/whoami'));
    expect(failure.code).toBe('REPAIR_CLI_KEY_INVALID');
    expect(failure.text).toContain('Ajustes → Llave del Reparador');
    expect(failure.text).not.toContain(TEST_KEY);
  });

  it('403 is REPAIR_CLI_NETWORK and mentions Tailscale', async () => {
    const server = await fakeServer(() => ({ status: 403, body: {} }));
    close = server.close;
    const failure = await codeOf(createApi({ url: server.url, key: TEST_KEY }).get('/api/repairer/queue'));
    expect(failure.code).toBe('REPAIR_CLI_NETWORK');
    expect(failure.text).toContain('Tailscale');
  });

  it('429 is REPAIR_CLI_RATE_LIMITED', async () => {
    const server = await fakeServer(() => ({ status: 429, body: {} }));
    close = server.close;
    expect((await codeOf(createApi({ url: server.url, key: TEST_KEY }).get('/x'))).code).toBe('REPAIR_CLI_RATE_LIMITED');
  });

  it('500 is REPAIR_CLI_SERVER and never shows the key even if the server echoes it', async () => {
    const server = await fakeServer(() => ({ status: 500, body: { error: TEST_KEY } }));
    close = server.close;
    const failure = await codeOf(createApi({ url: server.url, key: TEST_KEY }).get('/x'));
    expect(failure.code).toBe('REPAIR_CLI_SERVER');
    expect(failure.text).not.toContain(TEST_KEY);
  });

  it('no network is REPAIR_CLI_SERVER', async () => {
    const server = await fakeServer(() => ({ status: 200, body: {} }));
    const url = server.url;
    await server.close();
    expect((await codeOf(createApi({ url, key: TEST_KEY }).get('/x'))).code).toBe('REPAIR_CLI_SERVER');
  });

  it('another refusal keeps the name the server gave (REPAIR_BAD_MOVE)', async () => {
    const server = await fakeServer(() => ({ status: 409, body: { error: 'REPAIR_BAD_MOVE' } }));
    close = server.close;
    const failure = await codeOf(createApi({ url: server.url, key: TEST_KEY }).post('/x', {}));
    expect(failure.code).toBe('REPAIR_CLI_REFUSED');
    expect(failure.text).toContain('REPAIR_BAD_MOVE');
  });
});
