import { problems, writeAudit } from '@vigia/db';
import { z } from 'zod';
import { and, eq, inArray } from 'drizzle-orm';
import { NoiseError } from '../noise/noise-errors.ts';
import { setProblemStatus } from '../problems/problem-status.ts';
import { CLI_ACTOR } from './cli-deps.ts';
import type { CliDeps } from './cli-deps.ts';
import { parseInput } from './parse-input.ts';

const MAX_BATCH = 100;
const CloseInput = z.strictObject({
  close: z
    .array(z.strictObject({ id: z.uuid(), as: z.enum(['resolved', 'test']), reason: z.string().min(1).max(300) }))
    .min(1)
    .max(MAX_BATCH),
});

/** Resolves problems, or marks them as test (is_test, status untouched). One unknown id stops the whole batch. */
export async function runCloseProblems(deps: CliDeps, input: unknown): Promise<{ resolved: number; test: number }> {
  const { close } = parseInput(CloseInput, input);
  const { db, serverId } = deps;
  const ids = [...new Set(close.map((c) => c.id))];
  const found = await db
    .select({ id: problems.id, title: problems.title })
    .from(problems)
    .where(and(eq(problems.serverId, serverId), inArray(problems.id, ids)));
  const titles = new Map(found.map((p) => [p.id, p.title]));
  const missing = ids.filter((id) => !titles.has(id));
  if (missing.length > 0) {
    throw new NoiseError('NOISE_NOT_FOUND', `problems not found, nothing was changed: ${missing.join(', ')}`);
  }
  const now = new Date(deps.now());
  const done = { resolved: 0, test: 0 };
  for (const { id, as, reason } of close) {
    if (as === 'resolved') await setProblemStatus(db, serverId, id, 'resolved', now);
    else await db.update(problems).set({ isTest: true }).where(and(eq(problems.id, id), eq(problems.serverId, serverId)));
    done[as] += 1;
    await writeAudit(
      db,
      serverId,
      { actor: CLI_ACTOR, device: null, event: 'problem.status', target: id, detail: { title: titles.get(id) ?? '', to: as, reason }, result: 'ok' },
      now,
    );
  }
  return done;
}
