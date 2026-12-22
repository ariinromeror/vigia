import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('repairer key routes', () => {
  it('lists an invented active key and an invented revoked one', async () => {
    const { call } = demoWorld();
    const { items } = (await call('GET', '/api/settings/repairer-keys')).body as {
      items: { prefix: string; revokedAt: string | null }[];
    };
    expect(items.map((i) => i.revokedAt === null)).toEqual([true, false]);
    expect(items.every((i) => i.prefix.startsWith('vgr_'))).toBe(true);
  });

  it('creating needs 6 digits; a bad code answers 401 ACTION_CODE_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('POST', '/api/settings/repairer-keys', { code: 'x' })).toEqual({
      status: 401,
      body: { error: 'ACTION_CODE_INVALID' },
    });
  });

  it('creating shows a vgr_demo key and saves nothing', async () => {
    const { call } = demoWorld();
    const before = await call('GET', '/api/settings/repairer-keys');
    const made = await call('POST', '/api/settings/repairer-keys', { code: '123456' });
    expect(made.status).toBe(201);
    expect((made.body as { key: string }).key).toMatch(/^vgr_demo/);
    expect(await call('GET', '/api/settings/repairer-keys')).toEqual(before);
  });

  it('revoking answers 204 and saves nothing', async () => {
    const { call } = demoWorld();
    const { items } = (await call('GET', '/api/settings/repairer-keys')).body as { items: { id: string }[] };
    expect((await call('DELETE', `/api/settings/repairer-keys/${items[0]?.id ?? ''}`)).status).toBe(204);
    expect(((await call('GET', '/api/settings/repairer-keys')).body as { items: unknown[] }).items).toHaveLength(2);
  });
});
