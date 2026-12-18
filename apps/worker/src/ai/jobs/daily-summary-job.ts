import { and, desc, eq, gte } from 'drizzle-orm';
import { redactSecrets } from '@vigia/shared';
import { problemScopeWhere, problems, setSetting } from '@vigia/db';
import { countAccesses } from './access-counts.ts';
import type { AccessCounts } from './access-counts.ts';
import { readLanguage, summaryEnabled } from './ai-settings.ts';
import type { ExplainDeps } from './explain-job.ts';

export type SummaryOutcome = 'off' | 'empty' | 'ready' | 'failed';

const accessLine = (a: AccessCounts): string =>
  `Logins in 24 h: panel ${String(a.panelOk)} (${String(a.panelFailed)} failed), SSH ${String(a.sshOk)} (${String(a.sshFailed)} failed)`;

/**
 * 08:00 summary of the real problems seen in the last 24 hours (not tests, startup noise or muted ones)
 * and the count of logins. Off until `ai.summary` is true.
 * Only titles and counts go out (redacted); the text and the login counts are kept in
 * `ai.summary-latest` for the panel.
 */
export async function runDailySummary(deps: ExplainDeps): Promise<SummaryOutcome> {
  const { db, serverId, now } = deps;
  try {
    if (!(await summaryEnabled(db, serverId))) return 'off';
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const rows = await db
      .select({ title: problems.title, count: problems.count, status: problems.status })
      .from(problems)
      .where(
        and(
          eq(problems.serverId, serverId),
          gte(problems.lastSeen, since),
          problemScopeWhere('real'),
        ),
      )
      .orderBy(desc(problems.lastSeen))
      .limit(20);
    const access = await countAccesses(db, serverId, now);
    const anyAccess = access.panelOk + access.panelFailed + access.sshOk + access.sshFailed > 0;
    if (rows.length === 0 && !anyAccess) return 'empty';
    const lines = [
      ...rows.map((r) => `${redactSecrets(r.title).text} (${String(r.count)} times, ${r.status})`),
      accessLine(access),
    ];
    const lang = await readLanguage(db, serverId);
    const answer = await deps.run((provider) => provider.summarizeDay({ lang, lines }));
    const day = now.toISOString().slice(0, 10);
    await setSetting(
      db,
      serverId,
      'ai.summary-latest',
      { day, text: answer.value, provider: answer.provider, access },
      now,
    );
    return 'ready';
  } catch (error) {
    deps.log(`worker: SUMMARY_FAILED ${error instanceof Error ? error.name : 'error'}`);
    return 'failed';
  }
}
