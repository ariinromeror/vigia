import { afterEach, describe, expect, it } from 'vitest';
import { closeCurrent, setup } from '../alerts/test-fixture.ts';
import { isPglite } from '../client.ts';
import { ensureApiRole } from '../roles/ensure-api-role.ts';

afterEach(closeCurrent);

describe('api role on the AI tables', () => {
  it('can write all three tables and still cannot touch audit_log', async () => {
    const { d, serverId } = await setup();
    if (!isPglite(d)) throw new Error('test: expected PGlite');
    const client = d.$client;
    await ensureApiRole(client, 'test-only-not-real');
    await client.query('SET ROLE vigia_api');
    await client.query(
      `INSERT INTO ai_connections (server_id, provider, key_cipher, last4) VALUES ('${serverId}', 'groq', 'v1:x', '1234')`,
    );
    await client.query(
      `INSERT INTO ai_usage (server_id, day, provider) VALUES ('${serverId}', '2026-12-13', 'groq')`,
    );
    await client.query(
      `INSERT INTO problem_explanations (server_id, fingerprint, lang, simple, technical, confidence, provider, model) VALUES ('${serverId}', 'f', 'es', 's', 't', 'high', 'groq', 'm')`,
    );
    await expect(client.query('DELETE FROM audit_log')).rejects.toThrow(/permission denied/);
    await client.query('RESET ROLE');
    expect(true).toBe(true);
  });
});
