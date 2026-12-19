import { passkeys } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { PasskeyView } from '@vigia/shared';
import { and, desc, eq } from 'drizzle-orm';
import { PasskeyError } from './passkey-errors.ts';

export type PasskeyRow = typeof passkeys.$inferSelect;

export function toPasskeyView(row: PasskeyRow, currentId: string | null): PasskeyView {
  return {
    id: row.id,
    label: row.label,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    current: row.id === currentId,
  };
}

export async function listPasskeys(db: Db, userId: string): Promise<PasskeyRow[]> {
  return db.select().from(passkeys).where(eq(passkeys.userId, userId)).orderBy(desc(passkeys.createdAt));
}

export async function findPasskeyByCredential(db: Db, credentialId: string): Promise<PasskeyRow | null> {
  const [row] = await db.select().from(passkeys).where(eq(passkeys.credentialId, credentialId));
  return row ?? null;
}

export async function findPasskey(db: Db, userId: string, id: string): Promise<PasskeyRow | null> {
  const [row] = await db.select().from(passkeys).where(and(eq(passkeys.id, id), eq(passkeys.userId, userId)));
  return row ?? null;
}

export async function insertPasskey(db: Db, values: typeof passkeys.$inferInsert): Promise<PasskeyRow> {
  try {
    const [row] = await db.insert(passkeys).values(values).returning();
    if (!row) throw new PasskeyError('PASSKEY_NOT_SAVED', 'passkey: the insert returned no row');
    return row;
  } catch (err) {
    if (err instanceof PasskeyError) throw err;
    const e = err as { code?: unknown; cause?: { code?: unknown } };
    if ((e.cause?.code ?? e.code) === '23505') {
      throw new PasskeyError('PASSKEY_EXISTS', 'passkey: this key is already registered', { cause: err });
    }
    throw err;
  }
}

export async function deletePasskey(db: Db, id: string): Promise<void> {
  await db.delete(passkeys).where(eq(passkeys.id, id));
}
