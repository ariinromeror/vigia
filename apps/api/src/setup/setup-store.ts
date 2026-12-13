import { eq, sql } from 'drizzle-orm';
import { setupState, users } from '@vigia/db';
import type { Db, SetupStateRow } from '@vigia/db';
import type { SetupPhase } from '@vigia/shared';

export const CODE_TTL_MS = 24 * 3_600_000;
export const MAX_TRIES = 10;
export const SESSION_TTL_MS = 30 * 60_000;

export type SetupPatch = Partial<Omit<SetupStateRow, 'serverId'>>;

export async function readSetupState(db: Db, serverId: string): Promise<SetupStateRow | undefined> {
  const [row] = await db.select().from(setupState).where(eq(setupState.serverId, serverId));
  return row;
}

/** Upsert by server: creates the row when missing, changes only the given columns otherwise. */
export async function saveSetupState(db: Db, serverId: string, patch: SetupPatch): Promise<void> {
  await db
    .insert(setupState)
    .values({ serverId, ...patch })
    .onConflictDoUpdate({ target: setupState.serverId, set: patch });
}

/** Adds one wrong try and returns the new total. Done in SQL so parallel guesses all count. */
export async function bumpFailedTries(db: Db, serverId: string): Promise<number> {
  const [row] = await db
    .update(setupState)
    .set({ failedTries: sql`${setupState.failedTries} + 1` })
    .where(eq(setupState.serverId, serverId))
    .returning();
  if (!row) throw new Error('setup-store: SETUP_STATE_MISSING there is no row to count a wrong try on');
  return row.failedTries;
}

export async function hasAnyUser(db: Db): Promise<boolean> {
  return (await db.select({ id: users.id }).from(users).limit(1)).length > 0;
}

export function isCodeLive(row: SetupStateRow, nowMs: number): boolean {
  return (
    row.codeHash !== null &&
    row.codeExpiresAt !== null &&
    row.codeExpiresAt.getTime() > nowMs &&
    row.failedTries < MAX_TRIES
  );
}

function isSessionLive(row: SetupStateRow, nowMs: number): boolean {
  return row.sessionHash !== null && row.sessionExpiresAt !== null && row.sessionExpiresAt.getTime() > nowMs;
}

/** Where the first-time wizard is. A live wizard session counts as open: the code is spent once it is used. */
export function phaseOf(row: SetupStateRow | undefined, hasUser: boolean, nowMs: number): SetupPhase {
  if (row?.completedAt) return 'done';
  if (row?.userCreatedAt) return 'finishing';
  if (hasUser) return 'done';
  if (row && (isCodeLive(row, nowMs) || isSessionLive(row, nowMs))) return 'open';
  return 'needs-code';
}

export async function loadPhase(db: Db, serverId: string, nowMs: number): Promise<SetupPhase> {
  return phaseOf(await readSetupState(db, serverId), await hasAnyUser(db), nowMs);
}
