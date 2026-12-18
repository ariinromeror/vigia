import type { NoiseRuleView } from '@vigia/shared';
import { hoursAgo } from './time.ts';

/** Why the demo's active rule exists; the muted demo problem shows the same words. */
export const DEMO_MUTE_REASON = 'Las miniaturas que faltan se rehacen solas';

const ACTIVE_ID = '00000000-0000-4000-8000-0000000000a1';
export const DEMO_PENDING_RULE_ID = '00000000-0000-4000-8000-0000000000a2';

/** One active rule that has muted a lot, and one waiting for the owner's code. Invented names only. */
export function demoNoiseRules(now: number): NoiseRuleView[] {
  const base = { source: 'container', proposedBy: 'claude', createdAt: hoursAgo(now, 72) } as const;
  return [
    { ...base, id: ACTIVE_ID, subject: 'blog', pattern: 'WARN thumbnail * missing*', reason: DEMO_MUTE_REASON,
      status: 'active', approvedAt: hoursAgo(now, 48), mutedCount: 333, lastMutedAt: hoursAgo(now, 3), problems: 1 },
    { ...base, id: DEMO_PENDING_RULE_ID, subject: 'tienda-demo', pattern: 'WARN cache miss for *',
      reason: 'Aviso normal cuando la caché está fría', status: 'proposed', approvedAt: null, mutedCount: 0,
      lastMutedAt: null, problems: 0 },
  ];
}
