import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

const KEY = 'sk-demo-key-9876';

describe('connections routes', () => {
  it('lists the saved Groq key with only its last 4', async () => {
    const { call } = demoWorld();
    const list = (await call('GET', '/api/settings/connections')).body as { provider: string; last4: string }[];
    expect(list).toMatchObject([{ provider: 'groq', last4: '4f2a' }]);
    expect(JSON.stringify(list)).not.toContain('sk-');
  });

  it('saving a key keeps only the last 4 and comes back on the next GET', async () => {
    const { call } = demoWorld();
    const saved = await call('PUT', '/api/settings/connections/claude', { key: KEY, code: '123456' });
    expect(saved.body).toMatchObject({ provider: 'claude', last4: '9876' });
    const list = (await call('GET', '/api/settings/connections')).body as { provider: string }[];
    expect(list.map((item) => item.provider)).toEqual(['groq', 'claude']);
    expect(JSON.stringify(list)).not.toContain(KEY);
  });

  it('saving again replaces the key of that provider', async () => {
    const { call } = demoWorld();
    await call('PUT', '/api/settings/connections/groq', { key: KEY, code: '123456' });
    const list = (await call('GET', '/api/settings/connections')).body as { last4: string }[];
    expect(list).toMatchObject([{ last4: '9876' }]);
  });

  it('a bad code answers 401 CONNECTION_CODE_INVALID and changes nothing', async () => {
    const { call } = demoWorld();
    const reply = await call('PUT', '/api/settings/connections/claude', { key: KEY, code: 'nope' });
    expect(reply).toEqual({ status: 401, body: { error: 'CONNECTION_CODE_INVALID' } });
    expect(((await call('GET', '/api/settings/connections')).body as unknown[]).length).toBe(1);
  });

  it('removing a key needs a code and then it is gone', async () => {
    const { call } = demoWorld();
    expect((await call('DELETE', '/api/settings/connections/groq', { code: 'x' })).status).toBe(401);
    expect((await call('DELETE', '/api/settings/connections/groq', { code: '123456' })).status).toBe(204);
    expect((await call('GET', '/api/settings/connections')).body).toEqual([]);
  });

  it('testing a connection answers 204 and an unknown provider 404', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/settings/connections/groq/test')).status).toBe(204);
    expect((await call('PUT', '/api/settings/connections/openai', { key: KEY, code: '123456' })).status).toBe(404);
  });
});
