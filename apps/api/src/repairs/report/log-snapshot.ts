import { problemLogSnapshots } from '@vigia/db';
import type { Db } from '@vigia/db';
import { type LogLine, redactSecrets } from '@vigia/shared';
import { and, desc, eq, inArray } from 'drizzle-orm';

const DELAY_MS = 30_000;
const TAIL = 200;
const LINE_MAX = 2000;
const KEEP_PER_PROBLEM = 3;
const MAX_PER_MINUTE = 5;
const MINUTE_MS = 60_000;

export interface SnapshotLogger {
  warn: (obj: object, msg: string) => void;
  error: (obj: object, msg: string) => void;
}

export interface SnapshotDeps {
  db: Db;
  serverId: string;
  readLogs: (app: string, tail: number) => Promise<LogLine[]>;
  /** Wait before reading. Default 30 000 ms. */
  delayMs?: number;
  log: SnapshotLogger;
  now: () => number;
}

export interface SnapshotScheduler {
  schedule: (problems: { id: string; app: string }[]) => void;
  /** Waits for the captures that already started (tests). */
  flush: () => Promise<void>;
}

/** Redacts first, then cuts, so a cut can never leave half a secret in view. */
function cleanLines(lines: LogLine[]): { lines: LogLine[]; truncated: boolean } {
  let truncated = false;
  const clean = lines.map((l) => {
    const text = redactSecrets(l.text).text;
    if (text.length > LINE_MAX) truncated = true;
    return { ...l, text: text.slice(0, LINE_MAX) };
  });
  return { lines: clean, truncated };
}

/** Takes the log lines of an app 30 s after one of its problems opens, so the report can show what came after. */
export function createSnapshotScheduler(deps: SnapshotDeps): SnapshotScheduler {
  const pending = new Map<string, NodeJS.Timeout>();
  const running = new Set<Promise<void>>();
  let startedAt: number[] = [];

  async function save(problemId: string, app: string): Promise<void> {
    const read = await deps.readLogs(app, TAIL);
    const { lines, truncated } = cleanLines(read);
    await deps.db.insert(problemLogSnapshots).values({
      serverId: deps.serverId,
      problemId,
      capturedAt: new Date(deps.now()),
      appName: app,
      lines,
      truncated,
    });
    const rows = await deps.db
      .select({ id: problemLogSnapshots.id })
      .from(problemLogSnapshots)
      .where(and(eq(problemLogSnapshots.serverId, deps.serverId), eq(problemLogSnapshots.problemId, problemId)))
      .orderBy(desc(problemLogSnapshots.capturedAt), desc(problemLogSnapshots.id));
    const old = rows.slice(KEEP_PER_PROBLEM).map((r) => r.id);
    if (old.length > 0) await deps.db.delete(problemLogSnapshots).where(inArray(problemLogSnapshots.id, old));
  }

  function fire(problemId: string, app: string): void {
    pending.delete(problemId);
    const now = deps.now();
    startedAt = startedAt.filter((t) => now - t < MINUTE_MS);
    if (startedAt.length >= MAX_PER_MINUTE) {
      deps.log.warn({ code: 'REPAIR_SNAPSHOT_SKIPPED', problemId, app }, 'log snapshot skipped: over 5 per minute');
      return;
    }
    startedAt.push(now);
    const job: Promise<void> = save(problemId, app)
      .catch((err: unknown) => {
        deps.log.error({ code: 'REPAIR_SNAPSHOT_FAILED', problemId, app, err }, 'log snapshot failed, not retried');
      })
      .finally(() => running.delete(job));
    running.add(job);
  }

  return {
    schedule(problemList) {
      for (const p of problemList) {
        if (pending.has(p.id)) continue;
        const timer = setTimeout(() => {
          fire(p.id, p.app);
        }, deps.delayMs ?? DELAY_MS);
        timer.unref();
        pending.set(p.id, timer);
      }
    },
    async flush() {
      await Promise.all([...running]);
    },
  };
}
