import type { TimedEvent } from './group-events.ts';

/** How many events each noise rule muted in a batch, and the time of its newest one. */
export function mutedHits(events: readonly TimedEvent[]): Map<string, { n: number; last: Date }> {
  const hits = new Map<string, { n: number; last: Date }>();
  for (const { quiet, at } of events) {
    if (quiet.muteRuleId === null) continue;
    const hit = hits.get(quiet.muteRuleId);
    if (!hit) hits.set(quiet.muteRuleId, { n: 1, last: at });
    else hits.set(quiet.muteRuleId, { n: hit.n + 1, last: at > hit.last ? at : hit.last });
  }
  return hits;
}
