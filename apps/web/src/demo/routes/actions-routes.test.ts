import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('app action route', () => {
  it('restart accepts any 6 digits', async () => {
    const { call } = demoWorld();
    for (const code of ['123456', '000000', '999999']) {
      const reply = await call('POST', '/api/apps/blog/actions', { action: 'restart', code });
      expect(reply).toEqual({ status: 200, body: { app: 'blog', action: 'restart', ok: true } });
    }
  });

  it('restart with a bad code answers 401 ACTION_CODE_INVALID', async () => {
    const { call } = demoWorld();
    for (const code of ['12345', '1234567', 'abcdef', '', undefined]) {
      const reply = await call('POST', '/api/apps/blog/actions', { action: 'restart', code });
      expect(reply).toEqual({ status: 401, body: { error: 'ACTION_CODE_INVALID' } });
    }
  });

  it('an app the demo does not manage answers 403 ACTION_NOT_ALLOWED', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/apps/caddy/actions', { action: 'stop', code: '123456' });
    expect(reply).toEqual({ status: 403, body: { error: 'ACTION_NOT_ALLOWED' } });
  });

  it('an unknown action answers 400 ACTION_INVALID', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/apps/blog/actions', { action: 'explode', code: '123456' });
    expect(reply).toEqual({ status: 400, body: { error: 'ACTION_INVALID' } });
  });
});
