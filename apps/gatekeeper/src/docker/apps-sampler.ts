import type { AppInfo, AppsSnapshot } from '@vigia/shared';
import { NO_USAGE, type StatsResult, type UsageTracker } from './app-usage.ts';
import { dockerJson } from './docker-request.ts';
import { listApps } from './list-apps.ts';

export const USAGE_EVERY_MS = 60_000;
export const USAGE_MAX_AGE_MS = 180_000;
/** A reading Docker does not finish is given up, so the report is not held back. */
export const USAGE_TIMEOUT_MS = 5_000;

export interface AppsSamplerDeps {
  socket: string;
  tracker: UsageTracker;
  now: () => number;
  log: (line: string) => void;
  usageTimeoutMs?: number | undefined;
}

/** The app with the tracker's last usage; NO_USAGE for a container that is not running. */
export function withUsage(app: AppInfo, tracker: UsageTracker, nowMs: number): AppInfo {
  const usage = app.state === 'running' ? tracker.get(app.name, app.startedAt, nowMs) : NO_USAGE;
  return { ...app, ...usage };
}

/** Reads every running app at once. One that fails is logged and left without a new reading. */
async function readUsage(deps: AppsSamplerDeps, running: AppInfo[], nowMs: number): Promise<void> {
  await Promise.all(
    running.map(async ({ name, startedAt }) => {
      try {
        const path = `/containers/${encodeURIComponent(name)}/stats?stream=false&one-shot=true`;
        const signal = AbortSignal.timeout(deps.usageTimeoutMs ?? USAGE_TIMEOUT_MS);
        const stats = await dockerJson<StatsResult>(deps.socket, 'GET', path, { signal });
        deps.tracker.record(name, startedAt, stats, nowMs);
      } catch {
        deps.log(`GK_USAGE_FAILED usage of ${name} could not be read`);
      }
    }),
  );
  deps.tracker.keep(new Set(running.map((a) => a.name)));
}

/** Lists the apps and, at most once a minute, reads the usage of the running ones. */
export function createAppsSampler(deps: AppsSamplerDeps): () => Promise<AppsSnapshot> {
  let readAt: number | null = null;
  return async () => {
    const now = deps.now();
    const apps = await listApps(deps.socket);
    if (readAt === null || now - readAt >= USAGE_EVERY_MS) {
      readAt = now;
      await readUsage(deps, apps.filter((a) => a.state === 'running'), now);
    }
    return { at: new Date(now).toISOString(), apps: apps.map((a) => withUsage(a, deps.tracker, now)) };
  };
}
