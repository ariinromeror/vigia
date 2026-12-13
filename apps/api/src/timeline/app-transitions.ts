import type { AppInfo } from '@vigia/shared';

export interface AppDowns {
  /** Apps that just stopped (running to exited, dead or restarting). */
  opened: string[];
  /** Apps that are running again after being down. */
  closed: string[];
}

const DOWN_STATES = new Set<AppInfo['state']>(['exited', 'dead', 'restarting']);

/** Compares two snapshots and tells which manageable apps went down or came back. */
export function detectAppDowns(prev: AppInfo[] | null, next: AppInfo[]): AppDowns {
  const result: AppDowns = { opened: [], closed: [] };
  if (!prev) return result;
  const before = new Map(prev.map((a) => [a.name, a]));
  for (const app of next) {
    const old = before.get(app.name);
    if (!old || !app.manageable || !old.manageable) continue;
    if (old.state === 'running' && DOWN_STATES.has(app.state)) result.opened.push(app.name);
    // A quick crash and restart between two snapshots: running both times, but the count went up.
    else if (old.state === 'running' && app.state === 'running' && app.restartCount > old.restartCount) {
      result.opened.push(app.name);
      result.closed.push(app.name);
    } else if (DOWN_STATES.has(old.state) && app.state === 'running') result.closed.push(app.name);
  }
  return result;
}
