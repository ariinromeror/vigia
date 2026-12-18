import { CheckStatus, classifyResult } from '@vigia/shared';
import type { CheckStatus as CheckStatusT, RawProbe, WebCheck } from '@vigia/shared';
import { closeTimelinePeriod, checkResults, insertTimelineEvent, webChecks } from '@vigia/db';
import { desc, eq } from 'drizzle-orm';
import type { Db } from '@vigia/db';
import { CheckError } from '../errors.ts';
import { detectCheckTransition } from './check-transitions.ts';
import { raiseCheckDown } from './raise-check-down.ts';
import { raiseWebSlow } from './raise-web-slow.ts';

const MAX_REDIRECTS = 3;

export interface RunCheckOptions {
  db: Db;
  check: WebCheck;
  now: () => Date;
  /** Overrides check.timeoutS * 1000 (used by tests). */
  timeoutMs?: number;
}

/** GET the url, following at most 3 redirects and never reading the body. */
async function probeUrl(url: string, timeoutMs: number): Promise<RawProbe & { errorCode: string | null }> {
  const started = performance.now();
  const signal = AbortSignal.timeout(timeoutMs);
  const done = (r: Partial<RawProbe> & { errorCode?: string }) => ({
    httpCode: null,
    timedOut: false,
    error: null,
    errorCode: r.errorCode ?? null,
    ...r,
    durationMs: Math.round(performance.now() - started),
  });
  try {
    let target = url;
    for (let hops = 0; hops <= MAX_REDIRECTS; hops++) {
      const res = await fetch(target, { redirect: 'manual', signal });
      void res.body?.cancel();
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location !== null) {
        target = new URL(location, target).toString();
        continue;
      }
      return done({ httpCode: res.status });
    }
    return done({ error: 'too_many_redirects', errorCode: 'too_many_redirects' });
  } catch {
    if (signal.aborted) return done({ timedOut: true, error: 'timeout', errorCode: 'timeout' });
    return done({ error: 'network_error', errorCode: 'network_error' });
  }
}

/** Probes one web check, classifies the outcome and stores one check_results row. */
export async function runCheck({ db, check, now, timeoutMs }: RunCheckOptions): Promise<RawProbe> {
  const { errorCode, ...probe } = await probeUrl(check.url, timeoutMs ?? check.timeoutS * 1000);
  const status = classifyResult(check.kind, probe);
  try {
    const [last] = await db
      .select({ status: checkResults.status })
      .from(checkResults)
      .where(eq(checkResults.checkId, check.id))
      .orderBy(desc(checkResults.at))
      .limit(1);
    await db.insert(checkResults).values({
      checkId: check.id,
      at: now(),
      status,
      httpCode: probe.httpCode,
      durationMs: probe.durationMs,
      errorCode,
    });
    await recordTransition(db, check, last ? CheckStatus.parse(last.status) : null, status, now());
  } catch (cause) {
    throw new CheckError('check_store_failed', `run-check: could not store result of ${check.id}`, { cause });
  }
  return probe;
}

/** Raises the slow-website notice and opens or closes the app-down period when a check crosses down. */
async function recordTransition(
  db: Db,
  check: WebCheck,
  prev: CheckStatusT | null,
  next: CheckStatusT,
  at: Date,
): Promise<void> {
  const [owner] = await db.select({ serverId: webChecks.serverId }).from(webChecks).where(eq(webChecks.id, check.id));
  if (!owner) return;
  if (next === 'up') await raiseWebSlow(db, owner.serverId, check, at);
  const change = detectCheckTransition(prev, next);
  const stillDown = prev === 'down' && next === 'down';
  if (change === null && !stillDown) return;
  if (next === 'down') await raiseCheckDown(db, owner.serverId, check, at);
  if (change === null) return;
  const refId = `check:${check.id}`;
  if (change === 'opened') {
    await insertTimelineEvent(db, {
      serverId: owner.serverId,
      at,
      kind: 'app-down',
      subject: check.name,
      appName: check.appName,
      refId,
      dedupeKey: `app-down:${refId}:${at.toISOString()}`,
    });
  } else {
    await closeTimelinePeriod(db, { serverId: owner.serverId, kind: 'app-down', refId, endedAt: at });
  }
}
