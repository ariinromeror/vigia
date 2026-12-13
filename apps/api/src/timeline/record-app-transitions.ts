import type { AppsSnapshot } from '@vigia/shared';
import { closeTimelinePeriod, insertTimelineEvent } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { ChangedTopic } from '../ingest/events-route.ts';
import { detectAppDowns, detectQuickRestarts } from './app-transitions.ts';

export interface AppTransitionDeps {
  db: Db;
  serverId: string;
  onChanged?: ((topic: ChangedTopic) => void) | undefined;
}

/** Writes app-down periods to the timeline when a container stops or comes back. */
export async function recordAppTransitions(
  deps: AppTransitionDeps,
  previous: AppsSnapshot['apps'] | null,
  next: AppsSnapshot,
): Promise<void> {
  const { opened, closed } = detectAppDowns(previous, next.apps);
  // A crash and restart between two snapshots opens and closes a period in one go.
  const quick = detectQuickRestarts(previous, next.apps);
  opened.push(...quick);
  closed.push(...quick);
  const at = new Date(next.at);
  for (const name of opened) {
    await insertTimelineEvent(deps.db, {
      serverId: deps.serverId,
      at,
      kind: 'app-down',
      subject: name,
      appName: name,
      refId: `container:${name}`,
      dedupeKey: `app-down:${name}:${next.at}`,
    });
  }
  for (const name of closed) {
    await closeTimelinePeriod(deps.db, {
      serverId: deps.serverId,
      kind: 'app-down',
      refId: `container:${name}`,
      endedAt: at,
    });
  }
  if (opened.length + closed.length > 0) deps.onChanged?.('timeline');
}
