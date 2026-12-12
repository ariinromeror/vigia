import { and, eq } from 'drizzle-orm';
import type { Db } from '../client.ts';
import { problemExplanations } from '../schema/ai.ts';

export interface ExplanationInput {
  fingerprint: string;
  lang: string;
  simple: string;
  technical: string;
  confidence: string;
  provider: string;
  model: string;
}

export async function getExplanation(db: Db, serverId: string, fingerprint: string, lang: string) {
  const [row] = await db
    .select()
    .from(problemExplanations)
    .where(
      and(
        eq(problemExplanations.serverId, serverId),
        eq(problemExplanations.fingerprint, fingerprint),
        eq(problemExplanations.lang, lang),
      ),
    );
  return row;
}

/** Saves the explanation; a repeat for the same fingerprint and language replaces it. */
export async function saveExplanation(
  db: Db,
  serverId: string,
  input: ExplanationInput,
  now: Date,
): Promise<void> {
  const { fingerprint, lang, ...rest } = input;
  await db
    .insert(problemExplanations)
    .values({ serverId, fingerprint, lang, ...rest, createdAt: now })
    .onConflictDoUpdate({
      target: [
        problemExplanations.serverId,
        problemExplanations.fingerprint,
        problemExplanations.lang,
      ],
      set: { ...rest, createdAt: now },
    });
}
