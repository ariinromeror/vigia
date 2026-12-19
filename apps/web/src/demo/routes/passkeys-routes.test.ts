import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('passkeys routes', () => {
  it('says there are devices, so the face button shows first', async () => {
    const { call } = demoWorld();
    expect(await call('GET', '/api/auth/methods')).toEqual({
      status: 200,
      body: { passkey: true },
    });
  });

  it('signing in with the face answers the demo session without asking the device', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/auth/passkey/options', {})).status).toBe(200);
    const reply = await call('POST', '/api/auth/passkey/verify', { response: {} });
    expect(reply).toMatchObject({ status: 200, body: { username: 'demo' } });
  });

  it('starts with an invented iPhone', async () => {
    const { call } = demoWorld();
    const list = (await call('GET', '/api/passkeys')).body as { items: { label: string }[] };
    expect(list.items.map((item) => item.label)).toEqual(['iPhone']);
  });

  it('adding needs 6 digits; a bad code answers 401 SECURITY_CODE_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('POST', '/api/passkeys/options', { code: 'x' })).toEqual({
      status: 401,
      body: { error: 'SECURITY_CODE_INVALID' },
    });
    expect((await call('POST', '/api/passkeys/options', { code: '123456' })).status).toBe(200);
  });

  it('an added device is listed next time and removing it takes it away', async () => {
    const { call } = demoWorld();
    const added = await call('POST', '/api/passkeys', { label: 'Mac', response: {} });
    expect(added.status).toBe(201);
    const id = (added.body as { id: string }).id;
    const names = async () =>
      ((await call('GET', '/api/passkeys')).body as { items: { label: string }[] }).items.map(
        (i) => i.label,
      );
    expect(await names()).toEqual(['iPhone', 'Mac']);
    expect((await call('DELETE', `/api/passkeys/${id}`)).status).toBe(204);
    expect(await names()).toEqual(['iPhone']);
  });

  it('a device without a name answers 400 and removing an unknown one answers 404', async () => {
    const { call } = demoWorld();
    expect(await call('POST', '/api/passkeys', { response: {} })).toEqual({
      status: 400,
      body: { error: 'PASSKEY_INVALID' },
    });
    expect(await call('DELETE', '/api/passkeys/nope')).toEqual({
      status: 404,
      body: { error: 'PASSKEY_NOT_FOUND' },
    });
  });
});
