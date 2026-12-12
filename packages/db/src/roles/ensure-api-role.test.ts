import { afterEach, describe, expect, it } from 'vitest';
import { closeCurrent, setup } from '../alerts/test-fixture.ts';
import { isPglite } from '../client.ts';
import type { PgliteDb } from '../client.ts';
import { ensureApiRole, RoleSetupError } from './ensure-api-role.ts';

afterEach(closeCurrent);

const PASSWORD = 'test-only-not-real';

async function prepare() {
  const { d, serverId } = await setup();
  if (!isPglite(d)) throw new Error('test: expected PGlite');
  const client = d.$client;
  await ensureApiRole(client, PASSWORD);
  const insert = `INSERT INTO audit_log (server_id, actor, event, kind, result) VALUES ('${serverId}', 'arin', 'logout', 'access', 'ok')`;
  return { client, serverId, insert };
}

describe('ensureApiRole', () => {
  it('api role can insert and select audit', async () => {
    const { client, insert } = await prepare();
    await client.query('SET ROLE vigia_api');
    await client.query(insert);
    const r = await client.query<{ actor: string }>('SELECT actor FROM audit_log');
    await client.query('RESET ROLE');
    expect(r.rows).toEqual([{ actor: 'arin' }]);
  });

  it('api role cannot update audit', async () => {
    const { client, insert } = await prepare();
    await client.query(insert);
    await client.query('SET ROLE vigia_api');
    await expect(client.query("UPDATE audit_log SET actor = 'x'")).rejects.toThrow(/permission denied/);
    await client.query('RESET ROLE');
  });

  it('api role cannot delete audit', async () => {
    const { client, insert } = await prepare();
    await client.query(insert);
    await client.query('SET ROLE vigia_api');
    await expect(client.query('DELETE FROM audit_log')).rejects.toThrow(/permission denied/);
    await client.query('RESET ROLE');
  });

  it('api role can update other tables', async () => {
    const { client } = await prepare();
    await client.query('SET ROLE vigia_api');
    const r = await client.query('UPDATE servers SET name = name');
    await client.query('RESET ROLE');
    expect(r.affectedRows).toBeGreaterThan(0);
  });

  it('running twice is harmless', async () => {
    const { client, insert } = await prepare();
    await ensureApiRole(client, 'another-test-password');
    await client.query('SET ROLE vigia_api');
    await client.query(insert);
    await expect(client.query("UPDATE audit_log SET actor = 'x'")).rejects.toThrow(/permission denied/);
    await client.query('RESET ROLE');
  });

  it('missing password throws DB_ROLE_SETUP_FAILED', async () => {
    const { d } = await setup();
    const client = (d as PgliteDb).$client;
    for (const empty of [undefined, '']) {
      const error = await ensureApiRole(client, empty).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(RoleSetupError);
      expect(error).toMatchObject({ code: 'DB_ROLE_SETUP_FAILED' });
    }
  });

  it('a password with quotes does not break setup or leak in errors', async () => {
    const { d } = await setup();
    const client = (d as PgliteDb).$client;
    await ensureApiRole(client, "it's a \\ tricky 'pass");
    const broken = { query: () => Promise.reject(new Error('boom')) };
    const error = await ensureApiRole(broken, 'secret-value').catch((e: unknown) => e);
    expect((error as Error).message).not.toContain('secret-value');
  });
});
