import { errorEvents, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { canBeMuted, ruleMatches } from '@vigia/shared';
import type { EventKind, EventSource, NoiseRuleInput } from '@vigia/shared';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';

/**
 * Mutes the open, not-test problems whose latest event the rule matches (and canBeMuted allows).
 * A problem already muted by another rule keeps that rule. Returns how many it muted.
 */
export async function applyRuleToOpenProblems(
  db: Db,
  serverId: string,
  rule: NoiseRuleInput & { id: string },
): Promise<number> {
  // The latest stored event of each candidate problem: its newest row in error_events.
  const latest = await db
    .selectDistinctOn([errorEvents.problemId], {
      problemId: errorEvents.problemId,
      source: errorEvents.source,
      kind: errorEvents.kind,
      app: errorEvents.appName,
      unit: errorEvents.unit,
      message: errorEvents.message,
    })
    .from(errorEvents)
    .innerJoin(problems, eq(problems.id, errorEvents.problemId))
    .where(
      and(
        eq(problems.serverId, serverId),
        eq(problems.status, 'open'),
        eq(problems.isTest, false),
        isNull(problems.mutedBy),
        eq(errorEvents.source, rule.source),
      ),
    )
    .orderBy(errorEvents.problemId, desc(errorEvents.at), desc(errorEvents.id));

  const hits = latest
    .map((row) => ({
      problemId: row.problemId,
      event: { ...row, source: row.source as EventSource, kind: row.kind as EventKind },
    }))
    .filter(({ event }) => canBeMuted(event) && ruleMatches(rule, event))
    .map(({ problemId }) => problemId);
  if (hits.length === 0) return 0;

  const muted = await db
    .update(problems)
    .set({ mutedBy: rule.id })
    .where(inArray(problems.id, hits))
    .returning();
  return muted.length;
}
