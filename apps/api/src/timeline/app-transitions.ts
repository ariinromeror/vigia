import type { AppInfo } from '@vigia/shared';

export interface AppDowns {
  /** Apps that just stopped (running to exited or dead). */
  opened: string[];
  /** Apps that are running again after being down. */
  closed: string[];
}

const DOWN_STATES = new Set<AppInfo['state']>(['exited', 'dead']);

/** Compares two snapshots and tells which manageable apps went down or came back. */
export function detectAppDowns(prev: AppInfo[] | null, next: AppInfo[]): AppDowns {
  const result: AppDowns = { opened: [], closed: [] };
  if (!prev) return result;
  const before = new Map(prev.map((a) => [a.name, a]));
  for (const app of next) {
    const old = before.get(app.name);
    if (!old || !app.manageable || !old.manageable) continue;
    if (old.state === 'running' && DOWN_STATES.has(app.state)) result.opened.push(app.name);
    else if (DOWN_STATES.has(old.state) && app.state === 'running') result.closed.push(app.name);
  }
  return result;
}

/**
 * Apps that crashed and restarted between two snapshots (restart count up, never seen exited or dead).
 * They show as running or restarting, never as down, so the timeline records a short period.
 */
export function detectQuickRestarts(prev: AppInfo[] | null, next: AppInfo[]): string[] {
  if (!prev) return [];
  const before = new Map(prev.map((a) => [a.name, a]));
  return next
    .filter((app) => {
      const old = before.get(app.name);
      return !!old && app.manageable && old.manageable && !DOWN_STATES.has(old.state) && !DOWN_STATES.has(app.state)
        && app.restartCount > old.restartCount;
    })
    .map((app) => app.name);
}
