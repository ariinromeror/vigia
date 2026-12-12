import { and, desc, eq, gte } from 'drizzle-orm';
import { redactSecrets } from '@vigia/shared';
import { problems, setSetting } from '@vigia/db';
import { readLanguage, summaryEnabled } from './ai-settings.ts';
import type { ExplainDeps } from './explain-job.ts';

export type SummaryOutcome = 'off' | 'empty' | 'ready' | 'failed';

/**
 * 08:00 summary of the problems seen in the last 24 hours. Off until `ai.summary` is true.
 * Only titles and counts go out (redacted); the text is kept in `ai.summary-latest` for the panel.
 */
export async function runDailySummary(deps: ExplainDeps): Promise<SummaryOutcome> {
  const { db, serverId, now } = deps;
  try {
    if (!(await summaryEnabled(db, serverId))) return 'off';
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const rows = await db
      .select({ title: problems.title, count: problems.count, status: problems.status })
      .from(problems)
      .where(and(eq(problems.serverId, serverId), gte(problems.lastSeen, since)))
      .orderBy(desc(problems.lastSeen))
      .limit(20);
    if (rows.length === 0) return 'empty';
    const lines = rows.map(
      (r) => `${redactSecrets(r.title).text} (${String(r.count)} times, ${r.status})`,
    );
    const lang = await readLanguage(db, serverId);
    const answer = await deps.run((provider) => provider.summarizeDay({ lang, lines }));
    const day = now.toISOString().slice(0, 10);
    await setSetting(
      db,
      serverId,
      'ai.summary-latest',
      { day, text: answer.value, provider: answer.provider },
      now,
    );
    return 'ready';
  } catch (error) {
    deps.log(`worker: SUMMARY_FAILED ${error instanceof Error ? error.name : 'error'}`);
    return 'failed';
  }
}
