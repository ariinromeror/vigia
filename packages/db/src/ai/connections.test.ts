import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { decrypt } from '@vigia/shared/crypto';
import { aiConnections } from '../schema/ai.ts';
import { closeCurrent, setup } from '../alerts/test-fixture.ts';
import {
  deleteConnection,
  listConnections,
  readConnectionKey,
  upsertConnection,
} from './connections.ts';

afterEach(closeCurrent);
const masterKey = randomBytes(32);
const FAKE = 'gsk_TESTONLYfakefakefake1234';
const now = new Date('2026-12-13T10:00:00Z');

describe('ai connections', () => {
  it('stores the key encrypted with only the last 4 visible', async () => {
    const { d, serverId } = await setup();
    await upsertConnection(d, serverId, 'groq', FAKE, masterKey, now);
    const [row] = await d.select().from(aiConnections);
    expect(row?.last4).toBe('1234');
    expect(row?.keyCipher).not.toContain(FAKE);
    expect(row?.keyCipher).not.toContain('TESTONLY');
    expect(decrypt(row?.keyCipher ?? '', masterKey)).toBe(FAKE);
  });

  it('overwrites the key of the same provider', async () => {
    const { d, serverId } = await setup();
    await upsertConnection(d, serverId, 'groq', FAKE, masterKey, now);
    await upsertConnection(d, serverId, 'groq', 'gsk_TESTONLYother9999', masterKey, now);
    expect(await d.select().from(aiConnections)).toHaveLength(1);
    expect(await readConnectionKey(d, serverId, 'groq', masterKey)).toBe('gsk_TESTONLYother9999');
  });

  it('lists providers with last4 and never the cipher or the key', async () => {
    const { d, serverId } = await setup();
    await upsertConnection(d, serverId, 'groq', FAKE, masterKey, now);
    const list = await listConnections(d, serverId);
    expect(list).toEqual([{ provider: 'groq', last4: '1234', updatedAt: now }]);
    expect(JSON.stringify(list)).not.toContain('TESTONLY');
  });

  it('reads undefined when the provider has no key', async () => {
    const { d, serverId } = await setup();
    expect(await readConnectionKey(d, serverId, 'claude', masterKey)).toBeUndefined();
  });

  it('removes a key', async () => {
    const { d, serverId } = await setup();
    await upsertConnection(d, serverId, 'groq', FAKE, masterKey, now);
    await deleteConnection(d, serverId, 'groq');
    expect(await listConnections(d, serverId)).toEqual([]);
  });
});
