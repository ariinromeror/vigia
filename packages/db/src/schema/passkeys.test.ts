import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { passkeys, servers, sessions, users } from './auth.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function seed() {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  const [user] = await db
    .insert(users)
    .values({ username: 'arin', passwordHash: 'h', totpSecretEnc: 'e' })
    .returning();
  if (!server || !user) throw new Error('test: seed failed');
  return { db, serverId: server.id, userId: user.id };
}

const key = (serverId: string, userId: string, credentialId: string) => ({
  serverId,
  userId,
  credentialId,
  publicKey: 'pk',
  label: 'iPhone',
  createdAt: new Date('2026-12-19T10:00:00Z'),
});

const session = (userId: string, idHash: string, passkeyId: string | null) => ({
  idHash,
  userId,
  csrfToken: 'csrf',
  expiresAt: new Date('2027-01-01T00:00:00Z'),
  ...(passkeyId ? { kind: 'passkey', passkeyId } : {}),
});

describe('passkeys table', () => {
  it('deleting a passkey deletes its sessions and no other', async () => {
    const { db: d, serverId, userId } = await seed();
    const [one, two] = await d
      .insert(passkeys)
      .values([key(serverId, userId, 'cred-1'), key(serverId, userId, 'cred-2')])
      .returning();
    if (!one || !two) throw new Error('test: keys missing');
    await d.insert(sessions).values([
      session(userId, 's-one-a', one.id),
      session(userId, 's-one-b', one.id),
      session(userId, 's-two', two.id),
      session(userId, 's-password', null),
    ]);
    await d.delete(passkeys).where(eq(passkeys.id, one.id));
    const left = (await d.select({ id: sessions.idHash }).from(sessions)).map((r) => r.id).sort();
    expect(left).toEqual(['s-password', 's-two']);
  });

  it('a new key starts with counter 0, no transports and never used', async () => {
    const { db: d, serverId, userId } = await seed();
    const [row] = await d.insert(passkeys).values(key(serverId, userId, 'cred-1')).returning();
    expect(row).toMatchObject({ counter: 0, transports: [], lastUsedAt: null });
  });

  it('the same credential id twice fails with a unique violation', async () => {
    const { db: d, serverId, userId } = await seed();
    await d.insert(passkeys).values(key(serverId, userId, 'same'));
    const err: unknown = await d
      .insert(passkeys)
      .values(key(serverId, userId, 'same'))
      .then(() => undefined, (e: unknown) => e);
    const code = (err as { cause?: { code?: unknown }; code?: unknown } | undefined);
    expect(code?.cause?.code ?? code?.code).toBe('23505');
  });

  it('a session without a key is a password session', async () => {
    const { db: d, userId } = await seed();
    const [row] = await d.insert(sessions).values(session(userId, 's', null)).returning();
    expect(row).toMatchObject({ kind: 'password', passkeyId: null });
  });
});
