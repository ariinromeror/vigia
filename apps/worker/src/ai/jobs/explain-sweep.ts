import { and, desc, eq, isNull } from 'drizzle-orm';
import { problemExplanations, problemScopeWhere, problems, takeExplainRequests } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { Lang } from '../ai-types.ts';
import { readLanguage, writeState, type AiState } from './ai-settings.ts';
import { explainOne, type ExplainDeps, type ExplainTarget } from './explain-job.ts';

const PER_RUN = 5;
const RETRY_AFTER_MS = 60 * 60 * 1000;

interface Job {
  target: ExplainTarget;
  lang: Lang;
}

async function missingExplanations(db: Db, serverId: string, lang: Lang): Promise<Job[]> {
  const rows = await db
    .select({
      fingerprint: problems.fingerprint,
      title: problems.title,
      sample: problems.sample,
      subject: problems.subject,
    })
    .from(problems)
    .leftJoin(
      problemExplanations,
      and(
        eq(problemExplanations.serverId, problems.serverId),
        eq(problemExplanations.fingerprint, problems.fingerprint),
        eq(problemExplanations.lang, lang),
      ),
    )
    .where(
      and(
        eq(problems.serverId, serverId),
        eq(problems.status, 'open'),
        problemScopeWhere('real'),
        isNull(problemExplanations.fingerprint),
      ),
    )
    .orderBy(desc(problems.lastSeen))
    .limit(PER_RUN);
  return rows.map((target) => ({ target, lang }));
}

async function requestedJobs(db: Db, serverId: string, now: Date): Promise<Job[]> {
  const jobs: Job[] = [];
  for (const request of await takeExplainRequests(db, serverId, now)) {
    const [target] = await db
      .select({
        fingerprint: problems.fingerprint,
        title: problems.title,
        sample: problems.sample,
        subject: problems.subject,
      })
      .from(problems)
      .where(and(eq(problems.serverId, serverId), eq(problems.fingerprint, request.fingerprint)));
    if (target && (request.lang === 'es' || request.lang === 'en'))
      jobs.push({ target, lang: request.lang });
  }
  return jobs;
}

/**
 * Explains open problems that have no explanation yet (new ones show up here within a minute) and
 * the ones Arin asked for in another language. `failed` remembers what went wrong for an hour so a
 * bad answer is never retried without end. Stops at the first «no quota» or «no key».
 */
export async function sweepExplanations(
  deps: ExplainDeps,
  failed: Map<string, number>,
): Promise<void> {
  const { db, serverId, now } = deps;
  const lang = await readLanguage(db, serverId);
  const jobs = [
    ...(await requestedJobs(db, serverId, now)),
    ...(await missingExplanations(db, serverId, lang)),
  ];
  let state: AiState = 'ok';
  for (const { target, lang: jobLang } of jobs) {
    const key = `${target.fingerprint}:${jobLang}`;
    const failedAt = failed.get(key);
    if (failedAt !== undefined && now.getTime() - failedAt < RETRY_AFTER_MS) continue;
    const outcome = await explainOne(deps, target, jobLang);
    if (outcome === 'failed') failed.set(key, now.getTime());
    if (outcome === 'no-quota' || outcome === 'off') {
      state = outcome;
      break;
    }
  }
  if (jobs.length > 0) await writeState(db, serverId, state, now);
}
