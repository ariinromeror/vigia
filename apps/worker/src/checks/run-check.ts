import { classifyResult } from '@vigia/shared';
import type { RawProbe, WebCheck } from '@vigia/shared';
import { checkResults } from '@vigia/db';
import type { Db } from '@vigia/db';
import { CheckError } from '../errors.ts';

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
    await db.insert(checkResults).values({
      checkId: check.id,
      at: now(),
      status,
      httpCode: probe.httpCode,
      durationMs: probe.durationMs,
      errorCode,
    });
  } catch (cause) {
    throw new CheckError('check_store_failed', `run-check: could not store result of ${check.id}`, { cause });
  }
  return probe;
}
