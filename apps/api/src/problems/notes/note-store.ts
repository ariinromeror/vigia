import { problemNotes } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { ProblemNote } from '@vigia/shared';
import { eq } from 'drizzle-orm';

/** The only place that touches `problem_notes`: nothing else may import that table. */
export async function hasNote(db: Db, problemId: string): Promise<boolean> {
  const rows = await db
    .select({ id: problemNotes.problemId })
    .from(problemNotes)
    .where(eq(problemNotes.problemId, problemId));
  return rows.length > 0;
}

export async function readNote(db: Db, problemId: string): Promise<ProblemNote | null> {
  const [row] = await db.select().from(problemNotes).where(eq(problemNotes.problemId, problemId));
  return row ? { body: row.body, updatedAt: row.updatedAt.toISOString() } : null;
}

export async function writeNote(db: Db, problemId: string, body: string, now: Date): Promise<ProblemNote> {
  const [row] = await db
    .insert(problemNotes)
    .values({ problemId, body, updatedAt: now })
    .onConflictDoUpdate({ target: problemNotes.problemId, set: { body, updatedAt: now } })
    .returning();
  if (!row) throw new Error('notes: upsert returned no row');
  return { body: row.body, updatedAt: row.updatedAt.toISOString() };
}

/** Returns false when there was no note to delete. */
export async function removeNote(db: Db, problemId: string): Promise<boolean> {
  const rows = await db.delete(problemNotes).where(eq(problemNotes.problemId, problemId)).returning();
  return rows.length > 0;
}
